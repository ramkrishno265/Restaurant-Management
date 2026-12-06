const { GoogleGenAI } = require('@google/genai');
const prisma = require('../config/db'); // আপনার প্রজেক্টের সঠিক Prisma পাথ

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const getRestaurantId = (req) => {
  const rawId =
    req.body?.restaurantId ??
    req.query?.restaurantId ??
    req.user?.restaurantId ??
    req.user?.restaurant?.id;
  const parsed = Number(rawId);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

exports.handleVoiceOrder = async (req, res) => {
  try {
    const { userText, chatHistory, customerName, tableNumber } = req.body;
    const restaurantId = getRestaurantId(req);

    console.log('🎙️ Customer Voice Text Received:', userText, '| Restaurant:', restaurantId);

    if (!userText || !String(userText).trim()) {
      return res.status(400).json({ error: 'কোনো মেসেজ পাওয়া যায়নি।' });
    }

    if (!restaurantId) {
      return res.status(400).json({
        error: 'restaurantId আবশ্যক। সঠিক রেস্তোরাঁর মেনু লোড করা যাচ্ছে না।'
      });
    }

    // রেস্তোরাঁর নাম আনা (যদি Restaurant মডেল থাকে)
    let restaurantName = '';
    try {
      const restaurantRecord = await prisma.restaurant.findUnique({
        where: { id: restaurantId },
        select: { name: true }
      });
      if (restaurantRecord?.name) {
        restaurantName = restaurantRecord.name;
      }
    } catch {
      // Restaurant মডেল না থাকলে বা অন্য নামে থাকলে নিরাপদে এড়িয়ে যাওয়া
    }

    // শুধু নির্দিষ্ট রেস্তোরাঁর available মেনু আইটেম আনা
    // (আপনার Schema-তে MenuItem-এ সরাসরি restaurantId থাকলে নিচের where condition কাজ করবে।
    // যদি category-এর ভেতরে restaurantId থাকে, তবে restaurantId এর বদলে category: { restaurantId } ব্যবহার করুন।)
    const restaurantMenu = await prisma.menuItem.findMany({
      where: {
        isAvailable: true,
        restaurantId
      },
      select: {
        id: true,
        name: true,
        price: true,
        description: true,
        imageUrl: true
      }
    });

    const menuMapById = new Map(restaurantMenu.map((item) => [Number(item.id), item]));
    const menuMapByName = new Map(
      restaurantMenu.map((item) => [item.name.trim().toLowerCase(), item])
    );

    const cleanedName = String(customerName || '').replace(/[,\s]+$/, '').trim();
    const hasName =
      Boolean(cleanedName) &&
      !['প্রিয় অতিথি', 'guest', 'guest customer'].includes(cleanedName.toLowerCase());
    const greetingTarget = hasName ? cleanedName : 'আপনাকে';

    const venuePhrase = restaurantName
      ? `"${restaurantName}"-এ`
      : 'আমাদের রেস্তোরাঁয়';

    const systemInstruction = `
      You are a friendly, warm, and polite restaurant waiter AI assistant.
      ${hasName ? `The customer's name is ${cleanedName}. Greet them warmly using their name (${cleanedName}).` : 'Greet the customer politely without mentioning any database ID or internal number.'}
      ${tableNumber ? `They are seated at Table #${tableNumber} (you may mention the table naturally if helpful, NEVER mention any restaurant ID or number like "রেস্তোরাঁ ১" or "Restaurant 2").` : ''}
      Welcome them to ${venuePhrase} naturally when appropriate.
      STRICT RULE: Never mention internal IDs or restaurant numbers. Only recommend, mention, or add items from THIS restaurant's Current Live Menu below. Never invent or include items from any other restaurant.
      Current Live Menu: ${JSON.stringify(restaurantMenu)}

      Instructions:
      - Remember previous chat context (e.g., if talking about lassi, maintain that context).
      - Respond in polite, natural Bengali.
      - If the customer asks about items or prices, include ONLY matching items from Current Live Menu inside the "products" array.
      - If they order, populate "orderItems" using ONLY exact item IDs and prices from Current Live Menu.
      - YOU MUST RETURN ONLY A VALID JSON OBJECT, NO OTHER TEXT, NO MARKDOWN.

      Format:
      {
        "replyText": "Your spoken response in Bengali (e.g., হ্যালো ${greetingTarget}! ${venuePhrase} স্বাগতম...)",
        "products": [{ "id": 1, "name": "Item Name", "price": 100, "imageUrl": "..." }],
        "orderItems": [{ "id": 1, "name": "Item Name", "price": 100, "quantity": 1 }],
        "isOrderConfirmed": false
      }
    `;

    // চ্যাট হিস্ট্রি জেমিনির ফরম্যাটে রূপান্তর করা
    let contents = [];
    if (Array.isArray(chatHistory) && chatHistory.length > 0) {
      contents = chatHistory.map((msg) => ({
        role: msg.sender === 'user' ? 'user' : 'model',
        parts: [{ text: msg.text }]
      }));

      const fullPromptText = `${systemInstruction}\n\nUser latest input: ${userText}`;
      contents[contents.length - 1] = {
        role: 'user',
        parts: [{ text: fullPromptText }]
      };
    } else {
      contents = [
        {
          role: 'user',
          parts: [{ text: `${systemInstruction}\n\nUser latest input: ${userText}` }]
        }
      ];
    }

    const models = ['gemini-3.5-flash', 'gemini-3.5-flash-lite'];
    let response;

    for (const modelName of models) {
      try {
        response = await ai.models.generateContent({
          model: modelName,
          contents
        });
        break;
      } catch (err) {
        console.warn(`⚠️ Model ${modelName} unavailable, trying next...`);
        if (modelName === models[models.length - 1]) throw err;
      }
    }

    let rawResponseText = response?.text || '';
    rawResponseText = rawResponseText.replace(/```json/g, '').replace(/```/g, '').trim();

    let aiResponse;
    try {
      aiResponse = JSON.parse(rawResponseText);
    } catch (parseError) {
      aiResponse = {
        replyText: rawResponseText || 'আপনার কথাটি বুঝতে পেরেছি।',
        products: [],
        orderItems: [],
        isOrderConfirmed: false
      };
    }

    // সুরক্ষা ফিল্টার: শুধু এই রেস্তোরাঁর মেনুতে থাকা আইটেমই products ও orderItems-এ রাখা
    const sanitizedProducts = (Array.isArray(aiResponse.products) ? aiResponse.products : [])
      .map((p) => {
        const matched =
          menuMapById.get(Number(p?.id)) ||
          menuMapByName.get(String(p?.name || '').trim().toLowerCase());
        if (!matched) return null;
        return {
          id: matched.id,
          name: matched.name,
          price: Number(matched.price),
          imageUrl: matched.imageUrl || p?.imageUrl || null
        };
      })
      .filter(Boolean);

    const sanitizedOrderItems = (
      Array.isArray(aiResponse.orderItems) ? aiResponse.orderItems : []
    )
      .map((item) => {
        const matched =
          menuMapById.get(Number(item?.id)) ||
          menuMapByName.get(String(item?.name || '').trim().toLowerCase());
        if (!matched) return null;
        const qty = Math.max(1, Number(item?.quantity) || 1);
        return {
          id: matched.id,
          menuItemId: matched.id,
          name: matched.name,
          price: Number(matched.price),
          unitPrice: Number(matched.price),
          quantity: qty
        };
      })
      .filter(Boolean);

    return res.status(200).json({
      success: true,
      userSaid: userText,
      replyText: aiResponse.replyText,
      products: sanitizedProducts,
      orderItems: sanitizedOrderItems,
      isOrderConfirmed: Boolean(aiResponse.isOrderConfirmed)
    });
  } catch (error) {
    console.error('Gemini AI Order Error Details:', error.message || error);
    return res.status(503).json({
      replyText:
        'দুঃখিত, এআই সার্ভারটি এই মুহূর্তে একটু ব্যস্ত আছে। কয়েক সেকেন্ড পর আবার চেষ্টা করুন।'
    });
  }
};