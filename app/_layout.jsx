import { Stack, usePathname, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { Provider, useDispatch, useSelector } from 'react-redux';
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Alert, AppState, BackHandler, Platform } from "react-native";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import "../global.css";
import { store } from '../store/store';
import { hydrateAuthThunk, logout } from '../store/slices/authSlice';
import { authService } from '../services/authService';
import { getJwtExpiryMs, isJwtExpired } from '../utils/tokenExpiry';
import { setUnauthorizedHandler } from '../utils/unauthorizedSession';

import PushNotificationRegistrar from "../components/PushNotificationRegistrar";
import AppActivityTracker from "../components/AppActivityTracker";

import * as Updates from "expo-updates";
import AppLoadingScreen from "../components/AppLoadingScreen";
import { KycAccessGate } from "../components/KycAccessGate";

import {
    useFonts,
    Lato_400Regular,
    Lato_700Bold,
    Lato_300Light,
    Lato_900Black,
} from "@expo-google-fonts/lato";

SplashScreen.preventAutoHideAsync().catch(console.warn);

function AppInit() {
    const dispatch = useDispatch();

    useEffect(() => {
        dispatch(hydrateAuthThunk());
    }, [dispatch]);

    return null;
}

function AndroidExitGuard() {
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        if (Platform.OS !== "android") return undefined;

        const onBackPress = () => {
            if (router.canGoBack()) {
                return false;
            }

            Alert.alert("Exit app", "Are you sure you want to exit the app?", [
                { text: "Cancel", style: "cancel" },
                { text: "Exit", style: "destructive", onPress: () => BackHandler.exitApp() },
            ]);
            return true;
        };

        const subscription = BackHandler.addEventListener("hardwareBackPress", onBackPress);
        return () => subscription.remove();
    }, [pathname, router]);

    return null;
}

function SessionExpiryGuard() {
    const dispatch = useDispatch();
    const router = useRouter();
    const token = useSelector((state) => state.auth.token);
    const isLoggedIn = useSelector((state) => state.auth.isLoggedIn);

    useEffect(() => {
        const signOut = () => {
            if (!isLoggedIn) return;
            dispatch(logout());
            authService.logout();
            router.replace('/(auth)/login');
        };

        return setUnauthorizedHandler(signOut);
    }, [dispatch, isLoggedIn, router]);

    useEffect(() => {
        if (!token || !isLoggedIn) return undefined;

        let expiryTimer;
        const signOutIfExpired = () => {
            if (!isJwtExpired(token)) return;
            dispatch(logout());
            authService.logout();
            router.replace('/(auth)/login');
        };

        const expiresAt = getJwtExpiryMs(token);
        if (expiresAt !== null) {
            const delay = expiresAt - Date.now();
            if (delay <= 0) signOutIfExpired();
            else expiryTimer = setTimeout(signOutIfExpired, Math.min(delay, 2147483647));
        }

        const subscription = AppState.addEventListener('change', (state) => {
            if (state === 'active') signOutIfExpired();
        });

        return () => {
            if (expiryTimer) clearTimeout(expiryTimer);
            subscription.remove();
        };
    }, [dispatch, isLoggedIn, router, token]);

    return null;
}

export default function RootLayout() {
    const canCheckForUpdates = !__DEV__
        && ["android", "ios"].includes(Platform.OS)
        && Updates.isEnabled;
    const [otaCheckFinished, setOtaCheckFinished] = useState(!canCheckForUpdates);
    const [otaUpdateStatus, setOtaUpdateStatus] = useState(canCheckForUpdates ? "checking" : null);
    const [fontLoadTimedOut, setFontLoadTimedOut] = useState(false);
    const [fontsLoaded, fontError] = useFonts({
        Manrope_500Medium: require("../assets/fonts/deals/Manrope_500Medium.ttf"),
        Manrope_700Bold: require("../assets/fonts/deals/Manrope_700Bold.ttf"),
        Inter_500Medium: require("../assets/fonts/deals/Inter_500Medium.ttf"),
        Inter_600SemiBold: require("../assets/fonts/deals/Inter_600SemiBold.ttf"),
        Inter_700Bold: require("../assets/fonts/deals/Inter_700Bold.ttf"),
        Lato_400Regular,
        Lato_700Bold,
        Lato_300Light,
        Lato_900Black,
    });

    useEffect(() => {
        if (!canCheckForUpdates) return undefined;

        let isMounted = true;
        const checkAndApplyUpdate = async () => {
            try {
                const update = await Updates.checkForUpdateAsync();
                if (!isMounted) return;
                if (!update.isAvailable) {
                    setOtaUpdateStatus(null);
                    setOtaCheckFinished(true);
                    return;
                }

                setOtaUpdateStatus("downloading");
                const result = await Updates.fetchUpdateAsync();
                if (!isMounted) return;
                if (!result.isNew && !result.isRollBackToEmbedded) {
                    setOtaUpdateStatus(null);
                    setOtaCheckFinished(true);
                    return;
                }

                setOtaUpdateStatus("applying");
                await Updates.reloadAsync();
                if (isMounted) {
                    setOtaUpdateStatus(null);
                    setOtaCheckFinished(true);
                }
            } catch (error) {
                console.warn("OTA update check/apply failed; continuing with the installed update:", error);
                if (isMounted) {
                    setOtaUpdateStatus(null);
                    setOtaCheckFinished(true);
                }
            }
        };

        void checkAndApplyUpdate();
        return () => {
            isMounted = false;
        };
    }, [canCheckForUpdates]);

    useEffect(() => {
        if (fontsLoaded || fontError) return undefined;

        const timeout = setTimeout(() => {
            setFontLoadTimedOut(true);
        }, 3000);

        return () => clearTimeout(timeout);
    }, [fontsLoaded, fontError]);

    useEffect(() => {
        SplashScreen.hideAsync().catch((error) => {
            console.warn("SplashScreen.hideAsync error:", error);
        });
    }, []);

    if ((!fontsLoaded && !fontError && !fontLoadTimedOut) || !otaCheckFinished) {
        return <AppLoadingScreen updateStatus={otaUpdateStatus} />;
    }

    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <Provider store={store}>
                <BottomSheetModalProvider>
                    <SafeAreaProvider>
                        <StatusBar style="dark" />
                        <AppInit />
                        <AndroidExitGuard />
                        <SessionExpiryGuard />
                        <AppActivityTracker />
                        <PushNotificationRegistrar />
                        <KycAccessGate>
                            <Stack>
                                <Stack.Screen name="index" options={{ headerShown: false }} />
                                <Stack.Screen name="(auth)" options={{ headerShown: false, animation: "none" }} />
                                <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: "none" }} />
                                <Stack.Screen name="(screens)" options={{ headerShown: false, animation: "none" }} />
                            </Stack>
                        </KycAccessGate>
                    </SafeAreaProvider>
                </BottomSheetModalProvider>
            </Provider>
        </GestureHandlerRootView>
    );
}
