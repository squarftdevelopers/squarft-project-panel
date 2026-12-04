import { Text, View } from "react-native";

export const PROVIDER_GOOGLE = undefined;

export default function ProjectLocationMap() {
    return (
        <View className="flex-1 bg-gray-100 items-center justify-center px-8">
            <Text className="text-center text-gray-600">
                Search for an address or use your current location.
            </Text>
        </View>
    );
}
