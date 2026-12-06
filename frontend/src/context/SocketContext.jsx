import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
    const [socket, setSocket] = useState(null);

    useEffect(() => {
        // সরাসরি Render-এর ব্যাকএন্ড URL
        const newSocket = io('https://restaurant-management-qjy5.onrender.com', {
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionAttempts: Infinity, // ✅ server ghumiye gele-o bar bar chesta korbe
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
        });

        setSocket(newSocket);

        newSocket.on('connect', () => {
            console.log('✅ Socket Connected Successfully ID:', newSocket.id);
        });

        newSocket.on('connect_error', (err) => {
            console.warn('⚠️ Socket Connection Warning:', err.message);
        });

        return () => {
            newSocket.disconnect();
        };
    }, []);

    return (
        <SocketContext.Provider value={socket}>
            {children}
        </SocketContext.Provider>
    );
};

export const useSocket = () => useContext(SocketContext);
