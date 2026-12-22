
import { io } from "socket.io-client";

const API_URL = import.meta.env.VITE_API_URL;

console.log("Socket.IO backend URL:", API_URL);

export const socket = io(API_URL, {
    autoConnect: false,
    withCredentials: true,
    transports: ["websocket"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 2000,
    reconnectionDelayMax: 10000,
    timeout: 10000
});

// ==========================================
// SOCKET EVENT LISTENERS
// ==========================================

socket.on("connect", () => {
    console.log("Socket.IO connected successfully:", socket.id);
});

socket.on("disconnect", (reason) => {
    console.warn("Socket.IO disconnected:", reason);
});

socket.on("connect_error", (error) => {
    console.error("Socket.IO connection error:", error.message);
});

socket.on("reconnect_attempt", (attempt) => {
    console.log("Socket.IO reconnect attempt:", attempt);
});

socket.on("reconnect", (attempt) => {
    console.log("Socket.IO reconnected after attempts:", attempt);
});


// ==========================================
// CONNECT SOCKET
// ==========================================

export const connectSocket = (accessToken) => {
    if (!API_URL) {
        console.error("VITE_API_URL is missing from frontend environment variables.");
        return;
    }

    if (!accessToken) {
        console.error("Socket connection failed: access token is missing.");
        return;
    }

    socket.auth = {
        token: accessToken
    };

    if (socket.connected) {
        console.log("Socket.IO is already connected.");
        return;
    }

    if (socket.active) {
        console.log("Socket.IO connection or reconnection is already active.");
        return;
    }

    console.log("Attempting Socket.IO connection...");

    socket.connect();
};


// ==========================================
// DISCONNECT SOCKET
// ==========================================

export const disconnectSocket = () => {
    if (socket.connected || socket.active) {
        console.log("Disconnecting Socket.IO...");
        socket.disconnect();
    }
};
