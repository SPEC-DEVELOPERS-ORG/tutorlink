import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useAuth } from "../context/AuthContext";
import { AppButton } from "../components/AppButton";
import { BrandLogo } from "../components/BrandLogo";
import { ChangePasswordScreen } from "../features/auth/screens/ChangePasswordScreen";
import { ParentProfileScreen } from "../features/parent/screens/ParentProfileScreen";
import { ParentProfileFormScreen } from "../features/parent/screens/ParentProfileFormScreen";
import { ParentAccountScreen } from "../features/parent/screens/ParentAccountScreen";
import { RequestSubmissionScreen } from "../features/request-form/screens/RequestSubmissionScreen";
import { RequestsListScreen } from "../features/requests/screens/RequestsListScreen";
import { RequestDetailScreen } from "../features/requests/screens/RequestDetailScreen";
import { tokens } from "../theme/tokens";

const Stack = createNativeStackNavigator();

function ParentHome({ navigation }) {
  const { logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <View style={styles.container}>
      <BrandLogo variant="full" style={styles.logo} />
      <Text style={styles.title}>Parent Dashboard</Text>
      <Text style={styles.subtitle}>Welcome to TutorLink</Text>
      <AppButton
        title="My Profile"
        onPress={() => navigation.navigate("ParentProfile")}
      />
      <AppButton
        title="Request Tutoring"
        onPress={() => navigation.navigate("RequestSubmission")}
      />
      <AppButton
        title="My Requests"
        variant="secondary"
        onPress={() => navigation.navigate("RequestsList")}
      />
      <AppButton
        title="Account Settings"
        variant="secondary"
        onPress={() => navigation.navigate("ParentAccount")}
      />
      <AppButton
        title="Change Password"
        variant="ghost"
        onPress={() => navigation.navigate("ChangePassword")}
      />
      <AppButton
        title="Sign Out"
        variant="danger"
        loading={signingOut}
        onPress={() => void handleSignOut()}
      />
    </View>
  );
}

export function ParentNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="ParentHome"
        component={ParentHome}
        options={{
          title: "Home",
          headerTitle: () => <BrandLogo variant="header" title="TutorLink" />,
        }}
      />
      <Stack.Screen
        name="ParentProfile"
        component={ParentProfileScreen}
        options={{ title: "Parent Profile" }}
      />
      <Stack.Screen
        name="ParentProfileForm"
        component={ParentProfileFormScreen}
        options={{ title: "Edit Parent Profile" }}
      />
      <Stack.Screen
        name="ParentAccount"
        component={ParentAccountScreen}
        options={{ title: "Account Settings" }}
      />
      <Stack.Screen
        name="RequestSubmission"
        component={RequestSubmissionScreen}
        options={{ title: "Request Tutoring" }}
      />
      <Stack.Screen
        name="RequestsList"
        component={RequestsListScreen}
        options={{ title: "My Requests" }}
      />
      <Stack.Screen
        name="RequestDetail"
        component={RequestDetailScreen}
        options={{ title: "Request Details" }}
      />
      <Stack.Screen
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{ title: "Change Password" }}
      />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: tokens.spacing.lg,
    gap: tokens.spacing.md,
    backgroundColor: tokens.colors.background,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: tokens.colors.textPrimary,
  },
  logo: {
    maxWidth: 280,
    marginBottom: tokens.spacing.xs,
  },
  subtitle: {
    fontSize: 14,
    color: tokens.colors.textSecondary,
    marginBottom: tokens.spacing.lg,
  },
});
