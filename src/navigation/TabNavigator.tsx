import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import HomeScreen from '../screens/Home/HomeScreen';
import TripPlannerScreen from '../screens/Explore';
import VehiclesScreen from '../screens/Profile/VehiclesScreen';
import VehicleListScreen from '../screens/Profile/VehicleListScreen';
import ScanScreen from '../screens/Charging/ScanScreen';

const Tab = createBottomTabNavigator();

/**
 * Neo-bento navigation: the QR scanner entry lives exclusively on the Home grid (`HomeScreen`),
 * so other tab pages do not show a floating scanner button.
 */
export default function TabNavigator() {
    return (
        <Tab.Navigator
            initialRouteName="Map"
            tabBar={() => null}
            screenOptions={{
                headerShown: false,
            }}
        >
            <Tab.Screen name="Map" component={HomeScreen} />
            <Tab.Screen name="Explore" component={TripPlannerScreen} />
            <Tab.Screen name="MyVehicles" component={VehiclesScreen} />
            <Tab.Screen name="Vehicles" component={VehicleListScreen} />
            <Tab.Screen name="Scan" component={ScanScreen} />
        </Tab.Navigator>
    );
}
