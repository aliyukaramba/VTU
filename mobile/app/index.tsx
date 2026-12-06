import { Redirect } from "expo-router";

/** Entry point. AuthGate in the root layout decides between (auth) and (tabs). */
export default function Index() {
  return <Redirect href="/(tabs)" />;
}
