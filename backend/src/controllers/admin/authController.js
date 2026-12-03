const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../../config/db");

const JWT_SECRET = process.env.JWT_SECRET || "your-super-secret-key";
const STAFF_ROLES = ["CASHIER", "KITCHEN", "WAITER"];

// রোল অনুযায়ী লগইন-পরবর্তী ড্যাশবোর্ড/অর্ডার রাউট
function getRedirectPathByRole(role) {
  switch (role) {
    case "SUPER_ADMIN":
      return "/superadmin/dashboard";
    case "ADMIN":
      return "/admin/orders";
    case "CASHIER":
      return "/pos/orders";
    case "KITCHEN":
      return "/kitchen/orders";
    case "WAITER":
      return "/waiter/tables";
    default:
      return "/admin/orders";
  }
}

async function generateUniqueBranchCode(restaurantName = "RST") {
  const prefix = restaurantName
    .replace(/[^a-zA-Z]/g, "")
    .slice(0, 3)
    .toUpperCase()
    .padEnd(3, "X");

  for (let i = 0; i < 10; i++) {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const code = `${prefix}-${randomNum}`;
    const existing = await prisma.restaurant.findUnique({
      where: { branchCode: code },
    });
    if (!existing) return code;
  }

  return `${prefix}-${Date.now().toString().slice(-4)}`;
}

async function generateUniqueStaffId() {
  for (let i = 0; i < 10; i++) {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const staffId = `EMP-${randomNum}`;
    const existing = await prisma.user.findUnique({
      where: { staffId },
    });
    if (!existing) return staffId;
  }

  return `EMP-${Date.now().toString().slice(-5)}`;
}

function signToken(user, expiresIn = "7d") {
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
      restaurantId: user.restaurantId,
    },
    JWT_SECRET,
    { expiresIn }
  );
}

const signup = async (req, res) => {
  try {
    const {
      fullName,
      email,
      phone,
      password,
      role = "ADMIN",
      restaurantName,
      branchCode,
      address,
    } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Full name, email, and password are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedRole = String(role).toUpperCase();

    if (normalizedRole === "SUPER_ADMIN") {
      return res.status(403).json({
        success: false,
        message: "SUPER_ADMIN cannot be registered via public signup.",
      });
    }

    const allowedRoles = ["ADMIN", ...STAFF_ROLES];
    if (!allowedRoles.includes(normalizedRole)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role selected.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long.",
      });
    }

    const conflictConditions = [{ email: normalizedEmail }];
    if (phone && phone.trim() !== "") {
      conflictConditions.push({ phone: phone.trim() });
    }

    const existingUser = await prisma.user.findFirst({
      where: { OR: conflictConditions },
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email or phone already exists.",
      });
    }

    let targetRestaurantId = null;
    let createdRestaurant = null;

    if (normalizedRole === "ADMIN") {
      if (!restaurantName || !restaurantName.trim()) {
        return res.status(400).json({
          success: false,
          message: "Restaurant name is required for Admin registration.",
        });
      }

      const generatedCode = await generateUniqueBranchCode(restaurantName);
      const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

      createdRestaurant = await prisma.restaurant.create({
        data: {
          name: restaurantName.trim(),
          branchCode: generatedCode,
          address: address ? address.trim() : null,
          phone: phone && phone.trim() !== "" ? phone.trim() : null,
          plan: "TRIAL",
          subscriptionStatus: "ACTIVE",
          trialEndsAt,
          isActive: true,
        },
      });

      targetRestaurantId = createdRestaurant.id;
    } else {
      if (!branchCode || !branchCode.trim()) {
        return res.status(400).json({
          success: false,
          message: "Branch code is required to join a restaurant.",
        });
      }

      const restaurant = await prisma.restaurant.findUnique({
        where: { branchCode: branchCode.trim().toUpperCase() },
      });

      if (!restaurant) {
        return res.status(404).json({
          success: false,
          message: "No restaurant found with this branch code.",
        });
      }

      if (
        !restaurant.isActive ||
        restaurant.subscriptionStatus === "SUSPENDED" ||
        restaurant.subscriptionStatus === "EXPIRED"
      ) {
        return res.status(403).json({
          success: false,
          message:
            "This restaurant's subscription is inactive, expired, or suspended.",
        });
      }

      targetRestaurantId = restaurant.id;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const staffId = await generateUniqueStaffId();

    const newUser = await prisma.user.create({
      data: {
        fullName: fullName.trim(),
        email: normalizedEmail,
        phone: phone && phone.trim() !== "" ? phone.trim() : null,
        password: hashedPassword,
        role: normalizedRole,
        staffId,
        restaurantId: targetRestaurantId,
        isActive: true,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        staffId: true,
        isActive: true,
        restaurantId: true,
        createdAt: true,
        restaurant: {
          select: {
            id: true,
            name: true,
            branchCode: true,
            plan: true,
            subscriptionStatus: true,
            trialEndsAt: true,
            subscriptionEndsAt: true,
          },
        },
      },
    });

    const token = signToken(newUser);

    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      token,
      redirectTo: getRedirectPathByRole(newUser.role),
      user: newUser,
      branchCode: createdRestaurant
        ? createdRestaurant.branchCode
        : newUser.restaurant?.branchCode,
    });
  } catch (error) {
    console.error("Signup error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error during signup.",
    });
  }
};

const login = async (req, res) => {
  try {
    const { email, identifier, password, rememberMe = true } = req.body;
    const loginInput = email || identifier;

    if (!loginInput || !String(loginInput).trim() || !password) {
      return res.status(400).json({
        success: false,
        message: "Email (or Staff ID) and password are required.",
      });
    }

    const trimmedIdentifier = String(loginInput).trim();
    const normalizedEmail = trimmedIdentifier.toLowerCase();
    const normalizedStaffId = trimmedIdentifier.toUpperCase();

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: normalizedEmail }, { staffId: normalizedStaffId }],
      },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
            branchCode: true,
            plan: true,
            subscriptionStatus: true,
            trialEndsAt: true,
            subscriptionEndsAt: true,
            isActive: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive. Please contact your administrator.",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    // SUPER_ADMIN বাদে বাকি স্টাফ ও ADMIN-এর রেস্তোরাঁ ও সাবস্ক্রিপশন চেক
    if (user.role !== "SUPER_ADMIN") {
      if (!user.restaurant || !user.restaurant.isActive) {
        return res.status(403).json({
          success: false,
          message: "Restaurant outlet is currently inactive.",
        });
      }

      if (
        user.restaurant.subscriptionStatus === "SUSPENDED" ||
        user.restaurant.subscriptionStatus === "EXPIRED"
      ) {
        return res.status(403).json({
          success: false,
          message: "Subscription expired or suspended. Please renew your plan.",
        });
      }

      const now = new Date();

      if (
        user.restaurant.plan === "TRIAL" &&
        user.restaurant.trialEndsAt &&
        new Date(user.restaurant.trialEndsAt) < now
      ) {
        return res.status(403).json({
          success: false,
          message: "Your 14-day free trial has expired. Please upgrade your plan.",
        });
      }

      if (
        user.restaurant.plan !== "TRIAL" &&
        user.restaurant.subscriptionEndsAt &&
        new Date(user.restaurant.subscriptionEndsAt) < now
      ) {
        return res.status(403).json({
          success: false,
          message: "Subscription period has ended. Please renew to continue.",
        });
      }
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = signToken(user, rememberMe ? "30d" : "1d");
    const redirectTo = getRedirectPathByRole(user.role);

    const safeUser = {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      staffId: user.staffId,
      isActive: user.isActive,
      restaurantId: user.restaurantId,
      restaurant: user.restaurant,
    };

    return res.status(200).json({
      success: true,
      message: `Logged in as ${user.role}`,
      token,
      redirectTo,
      user: safeUser,
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error during login.",
    });
  }
};

module.exports = {
  signup,
  login,
};