import { useKycAccess } from "../../components/KycAccessGate";
import { Redirect, Stack } from "expo-router";
import { useSelector } from "react-redux";

export default function TabsLayout() {
    const { isLoggedIn, authChecked } = useSelector((state) => state.auth);

    const { approved } = useKycAccess();
    if (authChecked && !isLoggedIn) {
        return <Redirect href="/(auth)/login" />;
    }
    if (!approved) return null;

    return (
        <>
            <Stack screenOptions={{ headerShown: false, animation: "none" }}>
                <Stack.Screen name="home" />
                <Stack.Screen name="add-project" />
                <Stack.Screen name="settings" />
            </Stack>
        </>
    );
}
