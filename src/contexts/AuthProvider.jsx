
import { useContext, useEffect, useState } from "react";

import { setAuthToken } from "../api/apiClient";
import { AuthContext } from "./CreateContext";

import {
    connectSocket,
    disconnectSocket
} from "../services/io/socketService";


export function AuthProvider({ children }) {

    const [currentUser, setCurrentUser] = useState(null);
    const [accessToken, setAccessToken] = useState(null);
    const [isLoading, setIsLoading] = useState(true);


    // =========================================
    // RESTORE AUTHENTICATION
    // =========================================

    useEffect(() => {

        const restoreAuthentication = () => {

            try {

                const storedUser = sessionStorage.getItem("solarGuardUser");
                const storedAccessToken = sessionStorage.getItem("solarGuardAccessToken");
                const storedRefreshToken = sessionStorage.getItem("solarGuardRefreshToken");

                if (storedUser && storedAccessToken && storedRefreshToken) {

                    const user = JSON.parse(storedUser);

                    setCurrentUser(user);
                    setAccessToken(storedAccessToken);
                    setAuthToken(storedAccessToken);

                } else {

                    setCurrentUser(null);
                    setAccessToken(null);
                    setAuthToken(null);

                }

            } catch (error) {

                console.error("Failed to restore authentication:", error);

                sessionStorage.removeItem("solarGuardUser");
                sessionStorage.removeItem("solarGuardAccessToken");
                sessionStorage.removeItem("solarGuardRefreshToken");

                setCurrentUser(null);
                setAccessToken(null);
                setAuthToken(null);

            } finally {

                setIsLoading(false);

            }

        };

        restoreAuthentication();

    }, []);


    // =========================================
    // SOCKET.IO CONNECTION
    // =========================================

    useEffect(() => {

        if (isLoading) {
            return;
        }

        if (accessToken) {

            console.log("AuthProvider: connecting socket...");

            connectSocket(accessToken);

        } else {

            console.log("AuthProvider: no access token. Disconnecting socket.");

            disconnectSocket();

        }

    }, [accessToken, isLoading]);


    // =========================================
    // LOGIN
    // =========================================

    const login = (authData) => {

        if (!authData) {
            throw new Error("No authentication data was returned.");
        }

        const user = authData.user;
        const newAccessToken = authData.accessToken;
        const newRefreshToken = authData.refreshToken;

        if (!user) {
            throw new Error("Login response does not contain user data.");
        }

        if (!newAccessToken) {
            throw new Error("Login response does not contain an access token.");
        }

        if (!newRefreshToken) {
            throw new Error("Login response does not contain a refresh token.");
        }

        // Update React authentication state
        setCurrentUser(user);
        setAccessToken(newAccessToken);
        setAuthToken(newAccessToken);

        // Persist authentication
        sessionStorage.setItem("solarGuardUser", JSON.stringify(user));
        sessionStorage.setItem("solarGuardAccessToken", newAccessToken);
        sessionStorage.setItem("solarGuardRefreshToken", newRefreshToken);

        console.log("User authenticated:", {
            user_id: user.user_id,
            solar_status: user.solar_status
        });

    };


    // =========================================
    // LOGOUT
    // =========================================

    const logout = () => {

        // Disconnect Socket.IO
        disconnectSocket();

        // Clear authentication state
        setCurrentUser(null);
        setAccessToken(null);
        setAuthToken(null);

        // Clear stored authentication
        sessionStorage.removeItem("solarGuardUser");
        sessionStorage.removeItem("solarGuardAccessToken");
        sessionStorage.removeItem("solarGuardRefreshToken");

        console.log("User logged out successfully.");

    };


    // =========================================
    // AUTHENTICATION STATUS
    // =========================================

    const isAuthenticated = Boolean(currentUser && accessToken);


    // =========================================
    // CONTEXT PROVIDER
    // =========================================

    return (

        <AuthContext.Provider
            value={{
                currentUser,
                accessToken,
                isAuthenticated,
                isLoading,
                login,
                logout
            }}
        >

            {children}

        </AuthContext.Provider>

    );

}


// =========================================
// CUSTOM AUTH HOOK
// =========================================

export function useAuth() {
    return useContext(AuthContext);
}
