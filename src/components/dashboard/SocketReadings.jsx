import { useCallback, useEffect, useState } from "react";
import { Sun, Zap, Activity, Thermometer, BatteryCharging, Loader2, Wifi, WifiOff, AlertTriangle, RefreshCw} from "lucide-react";

import { socket, connectSocket } from "../../services/io/socketService";
import apiClient from "../../api/apiClient";
import { useAuth } from "../../contexts/AuthProvider";

const RING = 2 * Math.PI * 88;

const STATUS = {
    CHARGING: "Charging",
    DISCHARGING: "Discharging",
    IDLE: "Idle"
};

const DELAYS = [
    "[animation-delay:0ms]",
    "[animation-delay:150ms]",
    "[animation-delay:300ms]",
    "[animation-delay:450ms]",
    "[animation-delay:600ms]",
    "[animation-delay:750ms]"
];

const SocketReadings = () => {

    const {currentUser, accessToken, isLoading: isAuthLoading} = useAuth();

    console.log("Solar dashboard diagnostic:", {
    isAuthLoading,
    solar_status: currentUser?.solar_status,
    currentUser,
    socketConnected: socket.connected
});

    const [reading, setReading] = useState(null);

    const [isConnected, setIsConnected] = useState(socket.connected);

    const [connectionError, setConnectionError] = useState(null);

    const [isFetching, setIsFetching] = useState(true);

    const [fetchError, setFetchError] = useState(null);


    // =====================================
    // FETCH LATEST READING FROM DATABASE
    // =====================================

    const fetchLatestReading = useCallback(async () => {

        setIsFetching(true);
        setFetchError(null);

        try {

            const response = await apiClient.get("/hardware/latest");

            if (!response.data.success) {
                throw new Error(
                    response.data.message || "Failed to retrieve readings"
                );
            }

            setReading(response.data.reading || null);

            console.log(
                "Latest solar reading retrieved:",
                response.data.reading
            );

        } catch (error) {

            console.error(
                "Failed to fetch latest solar reading:",
                error
            );

            setFetchError(
                error.response?.data?.message ||
                error.message ||
                "Unable to retrieve solar readings."
            );

        } finally {

            setIsFetching(false);

        }

    }, []);


    // =====================================
    // SOCKET.IO + INITIAL REST FETCH
    // =====================================

    useEffect(() => {

        if (isAuthLoading) return;

        if (currentUser?.solar_status !== "CONNECTED") {

            setReading(null);
            setIsFetching(false);

            return;
        }

        // Fetch existing reading immediately.
        fetchLatestReading();

        // SOCKET CONNECTED
        const handleConnect = () => {

            setIsConnected(true);
            setConnectionError(null);

            console.log("Connected to Solar Guard:", socket.id);

        };


        // SOCKET DISCONNECTED
        const handleDisconnect = (reason) => {

            setIsConnected(false);

            console.log("Disconnected from Solar Guard:", reason);

        };


        // NEW ESP32 READING
        const handleReading = (data) => {

            console.log("Received live ESP32 data:", data);

            setReading(data);
            setFetchError(null);

        };


        // SOCKET CONNECTION ERROR
        const handleConnectionError = (error) => {

            console.error(
                "Socket connection failed:",
                error.message
            );

            setIsConnected(false);
            setConnectionError(error.message);

        };


        // REGISTER SOCKET LISTENERS
        socket.on("connect", handleConnect);
        socket.on("disconnect", handleDisconnect);
        socket.on("solar:reading", handleReading);
        socket.on("connect_error", handleConnectionError);

        setIsConnected(socket.connected);


        // CLEANUP
        return () => {

            socket.off("connect", handleConnect);
            socket.off("disconnect", handleDisconnect);
            socket.off("solar:reading", handleReading);
            socket.off("connect_error", handleConnectionError);

        };

    }, [
        isAuthLoading,
        currentUser?.solar_status,
        fetchLatestReading
    ]);


    // =====================================
    // RETRY
    // =====================================

    const handleRetry = () => {

        setConnectionError(null);

        if (accessToken && !socket.connected) {
            connectSocket(accessToken);
        }

        fetchLatestReading();

    };


    // =====================================
    // AUTHENTICATION LOADING
    // =====================================

    if (isAuthLoading) {
        return null;
    }


    // =====================================
    // SOLAR CONNECTION CHECK
    // =====================================

    if (currentUser?.solar_status !== "CONNECTED") {
        return null;
    }


    // =====================================
    // INITIAL DATA LOADING
    // =====================================

    if (isFetching && !reading) {

        return (
            <div className="flex min-h-64 flex-col items-center justify-center gap-4 rounded-3xl border border-slate-200 bg-white p-8 text-center">

                <Loader2 className="h-10 w-10 animate-spin text-emerald-500" />

                <div>
                    <h3 className="font-semibold text-slate-800">
                        Loading solar readings
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                        Retrieving your latest saved sensor readings...
                    </p>
                </div>

            </div>
        );

    }


    // =====================================
    // REST API ERROR
    // =====================================

    if (fetchError && !reading) {

        return (
            <div className="flex min-h-64 flex-col items-center justify-center gap-4 rounded-3xl border border-red-200 bg-white p-8 text-center">

                <AlertTriangle className="h-10 w-10 text-red-500" />

                <div>
                    <h3 className="font-semibold text-slate-800">
                        Unable to load solar readings
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                        {fetchError}
                    </p>
                </div>

                <button
                    onClick={handleRetry}
                    className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
                >
                    <RefreshCw size={16} />
                    Try again
                </button>

            </div>
        );

    }


    // =====================================
    // WAITING FOR FIRST SENSOR READING
    // =====================================

    if (!reading) {

        return (
            <div className="flex min-h-64 flex-col items-center justify-center gap-4 rounded-3xl border border-slate-200 bg-white p-8 text-center">

                <Activity className="h-10 w-10 text-emerald-500" />

                <div>
                    <h3 className="font-semibold text-slate-800">
                        Waiting for sensor readings
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                        Your solar system is connected. Waiting for the first ESP32 reading...
                    </p>
                </div>

                <button
                    onClick={handleRetry}
                    className="text-sm font-semibold text-emerald-600 hover:text-emerald-700"
                >
                    Refresh readings
                </button>

            </div>
        );

    }


    // =====================================
    // SENSOR DATA
    // =====================================

    const show = (value) => value ?? "--";

    const soc = reading.battery_soc ?? reading.state_of_charge;

    const level = Math.min(
        Math.max(Number(soc) || 0, 0),
        100
    );

    // MySQL TINYINT may return 0 or 1 instead of false or true.
    const noSolar =
        Number(reading.solar_sensor_installed) === 0 ||
        reading.solar_voltage === null ||
        reading.solar_voltage === undefined;

    const flowing =
        reading.charging_status === "CHARGING";


    // =====================================
    // DASHBOARD
    // =====================================

    return (

        <div className="relative overflow-hidden rounded-3xl bg-slate-950 p-5 text-white shadow-2xl shadow-emerald-900/20 sm:p-8">

            <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-500/20 blur-3xl" />

            <div className="pointer-events-none absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl" />

            <div className="relative">

                {/* HEADER */}

                <div className="flex flex-wrap items-center justify-between gap-3">

                    <div>
                        <h2 className="text-xl font-bold tracking-tight">
                            Live solar readings
                        </h2>

                        <p className="text-sm text-slate-400">
                            {reading.device_id}
                        </p>
                    </div>


                    <span
                        className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold ${
                            isConnected
                                ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                                : "border-amber-400/30 bg-amber-400/10 text-amber-300"
                        }`}
                    >

                        {isConnected ? (
                            <Wifi size={15} />
                        ) : (
                            <WifiOff size={15} />
                        )}

                        {isConnected ? "Live connection" : "Offline"}

                    </span>

                </div>


                {/* CONNECTION WARNING */}

                {!isConnected && (

                    <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-amber-400/20 bg-amber-400/10 p-3">

                        <div className="flex items-center gap-2 text-sm text-amber-200">
                            <AlertTriangle size={17} />

                            <span>
                                Live updates unavailable. Showing the last saved reading.
                            </span>
                        </div>

                        <button
                            onClick={handleRetry}
                            className="shrink-0 rounded-lg bg-amber-400/20 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-400/30"
                        >
                            Reconnect
                        </button>

                    </div>

                )}


                {/* REFRESH WARNING */}

                {fetchError && reading && (

                    <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/10 p-3 text-sm text-amber-200">
                        Could not refresh saved readings: {fetchError}
                    </div>

                )}


                {/* REFRESHING INDICATOR */}

                {isFetching && reading && (

                    <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">
                        <Loader2 size={14} className="animate-spin" />
                        Refreshing readings...
                    </div>

                )}


                {/* SOLAR AND BATTERY VISUALIZATION */}

                <div className="my-8 flex flex-col items-center gap-4 md:flex-row md:px-6">

                    {/* SOLAR PANEL */}

                    <div className="flex flex-col items-center">

                        <div className="flex h-32 w-32 items-center justify-center rounded-full bg-gradient-to-br from-amber-200 to-orange-500 shadow-2xl shadow-amber-500/50">

                            <Sun className="h-16 w-16 text-slate-950" />

                        </div>

                        <p className="mt-4 text-4xl font-black tabular-nums">

                            {noSolar
                                ? <span className="text-xl">Not installed</span>
                                : <>
                                    {show(reading.solar_voltage)}
                                    <span className="text-lg text-amber-300"> V</span>
                                </>
                            }

                        </p>

                        <p className="text-sm text-slate-400">
                            Solar panel
                        </p>

                    </div>


                    {/* ENERGY FLOW */}

                    <div className="flex w-full flex-1 flex-col items-center gap-3">

                        <Wire active={flowing} />

                        <span className="flex items-center gap-2 whitespace-nowrap rounded-full border border-amber-400/30 bg-amber-400/10 px-4 py-2 font-bold text-amber-200">

                            <Zap className="h-4 w-4" />

                            {show(reading.battery_power)} W

                        </span>

                        <Wire active={flowing} />

                    </div>


                    {/* BATTERY */}

                    <div className="flex flex-col items-center">

                        <div className="relative h-52 w-52">

                            <svg
                                viewBox="0 0 200 200"
                                className="h-full w-full -rotate-90"
                            >

                                <circle
                                    cx="100"
                                    cy="100"
                                    r="88"
                                    fill="none"
                                    stroke="#1e293b"
                                    strokeWidth="16"
                                />

                                <circle
                                    cx="100"
                                    cy="100"
                                    r="88"
                                    fill="none"
                                    stroke="#34d399"
                                    strokeWidth="16"
                                    strokeDasharray={`${(level / 100) * RING} ${RING}`}
                                    className="transition-all duration-700"
                                />

                            </svg>


                            <div className="absolute inset-0 flex flex-col items-center justify-center">

                                <BatteryCharging className="h-6 w-6 text-emerald-300" />

                                <p className="text-5xl font-black tabular-nums">
                                    {show(soc)}%
                                </p>

                                <p className="text-sm text-emerald-300">
                                    {STATUS[reading.charging_status] ?? "No data"}
                                </p>

                            </div>

                        </div>

                        <p className="mt-2 text-sm text-slate-400">
                            Battery charge
                        </p>

                    </div>

                </div>


                {/* SENSOR TILES */}

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">

                    <Tile
                        icon={Zap}
                        label="Battery voltage"
                        value={show(reading.battery_voltage)}
                        unit="V"
                        color="text-sky-300"
                    />

                    <Tile
                        icon={Activity}
                        label="Battery current"
                        value={show(reading.battery_current)}
                        unit="A"
                        color="text-violet-300"
                    />

                    <Tile
                        icon={Thermometer}
                        label="Battery temperature"
                        value={show(reading.battery_temperature)}
                        unit="°C"
                        color="text-emerald-300"
                    />

                    <Tile
                        icon={Thermometer}
                        label="Panel temperature"
                        value={noSolar
                            ? "Not installed"
                            : show(reading.solar_temperature)
                        }
                        unit={noSolar ? "" : "°C"}
                        color="text-orange-300"
                    />

                </div>

            </div>

        </div>

    );

};


// =====================================
// ENERGY FLOW
// =====================================

const Wire = ({ active }) => (

    <div className="flex h-16 flex-col items-center justify-between md:h-2 md:w-full md:flex-row">

        {DELAYS.map((delay) => (

            <span
                key={delay}
                className={`h-1.5 w-1.5 rounded-full bg-amber-400 ${
                    active
                        ? `animate-pulse motion-reduce:animate-none ${delay}`
                        : "opacity-25"
                }`}
            />

        ))}

    </div>

);


// =====================================
// SENSOR TILE
// =====================================

const Tile = ({ icon: Icon, label, value, unit, color }) => (

    <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur transition hover:border-white/25 hover:bg-white/10">

        <Icon className={`h-5 w-5 ${color}`} />

        <p className="mt-3 text-2xl font-bold tabular-nums">

            {value}

            {unit && (
                <span className="text-sm text-slate-400">
                    {" "}{unit}
                </span>
            )}

        </p>

        <p className="text-sm text-slate-400">
            {label}
        </p>

    </div>

);


export default SocketReadings;
