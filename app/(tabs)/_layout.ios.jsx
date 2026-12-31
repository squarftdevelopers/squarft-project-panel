import { useKycAccess } from "../../components/KycAccessGate";
import { Redirect, useRouter } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { DynamicColorIOS } from "react-native";
import { useSelector } from "react-redux";

const TAB_COLOR = "#4A43EC";

export default function TabsLayout() {
    const router = useRouter();
    const { isLoggedIn, authChecked } = useSelector((state) => state.auth);

    const { approved } = useKycAccess();
    if (authChecked && !isLoggedIn) {
        return <Redirect href="/(auth)/login" />;
    }
    if (!approved) return null;

    const openOnboarding = () => {
        router.navigate({ pathname: "/(tabs)/home", params: { startOnboarding: String(Date.now()) } });
    };

    return (
        <>
            <NativeTabs
                backBehavior="history"
                tintColor={DynamicColorIOS({ light: TAB_COLOR, dark: "#D0CCFF" })}
            >
                <NativeTabs.Trigger name="home">
                    <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
                    <NativeTabs.Trigger.Icon sf={{ default: "house", selected: "house.fill" }} />
                </NativeTabs.Trigger>
                {/* Handle taps ourselves while still allowing direct navigation to the form. */}
                <NativeTabs.Trigger
                    name="add-project"
                    disabled
                    listeners={{ tabPress: openOnboarding }}
                >
                    <NativeTabs.Trigger.Label>Add Project</NativeTabs.Trigger.Label>
                    <NativeTabs.Trigger.Icon sf={{ default: "plus.circle", selected: "plus.circle.fill" }} />
                </NativeTabs.Trigger>
                <NativeTabs.Trigger name="settings">
                    <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
                    <NativeTabs.Trigger.Icon sf={{ default: "gearshape", selected: "gearshape.fill" }} />
                </NativeTabs.Trigger>
            </NativeTabs>
        </>
    );
}
