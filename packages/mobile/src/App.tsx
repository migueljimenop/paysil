import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { StatusBar } from "expo-status-bar";

import { PagosScreen } from "./screens/PagosScreen";
import { ConsentsScreen } from "./screens/ConsentsScreen";
import { HistorialScreen } from "./screens/HistorialScreen";

const Tab = createBottomTabNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <StatusBar style="light" />
      <Tab.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: "#0f2a52" },
          headerTintColor: "#fff",
          tabBarActiveTintColor: "#0f2a52",
        }}
      >
        <Tab.Screen name="Pagar" component={PagosScreen} />
        <Tab.Screen name="Consentimientos" component={ConsentsScreen} />
        <Tab.Screen name="Historial" component={HistorialScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
