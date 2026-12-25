import { Tabs } from 'expo-router';
import React from 'react';
import { TabBar } from '@/components/TabBar';
import { useWide } from '@/components/ui';
import { colors } from '@/theme';

export default function TabsLayout() {
  const wide = useWide();
  return (
    <Tabs
      id="tabs"
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        sceneStyle: { backgroundColor: colors.bg },
        tabBarPosition: wide ? 'left' : 'bottom',
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="diary" options={{ title: 'Diary' }} />
      <Tabs.Screen name="exercise" options={{ title: 'Move' }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
      <Tabs.Screen name="profile" options={{ title: 'You' }} />
    </Tabs>
  );
}
