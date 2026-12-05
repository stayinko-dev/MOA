import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, typeScale } from '../../constants/theme';

const tabs = [
  { name: 'index', title: 'Home', icon: 'home-outline', active: 'home' },
  { name: 'explore', title: 'Explore', icon: 'search-outline', active: 'search' },
  { name: 'create', title: 'Create', icon: 'add-circle-outline', active: 'add-circle' },
  { name: 'activities', title: 'Activity', icon: 'notifications-outline', active: 'notifications' },
  { name: 'profile', title: 'Profile', icon: 'person-circle-outline', active: 'person-circle' },
] as const;

export default function TabLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.ink, tabBarInactiveTintColor: colors.muted,
      tabBarStyle: { height: 84, paddingTop: 9, paddingBottom: 22, backgroundColor: colors.paper, borderTopColor: colors.line },
      tabBarLabelStyle: { ...typeScale.caption, fontWeight: '600' }, sceneStyle: { backgroundColor: colors.paper } }}>
      {tabs.map((tab) => <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.title,
        tabBarIcon: ({ focused }) => <Ionicons name={focused ? tab.active as never : tab.icon as never} size={22} color={focused ? colors.ink : colors.muted} /> }} />)}
    </Tabs>
  );
}
