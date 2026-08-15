import { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  Button,
  StyleSheet,
  Alert,
} from "react-native";
import type { Consent } from "@paysil/shared";
import { api } from "../lib/api";

export function ConsentsScreen() {
  const [consents, setConsents] = useState<Consent[]>([]);

  async function load() {
    try {
      setConsents(await api.consents());
    } catch (e) {
      Alert.alert("Error", (e as Error).message);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function revoke(id: string) {
    await api.revokeConsent(id);
    await load();
  }

  return (
    <FlatList
      style={styles.container}
      data={consents}
      keyExtractor={(c) => c.id}
      ListEmptyComponent={<Text style={styles.muted}>No hay consentimientos.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.id}>{item.id}</Text>
            <Text style={styles.pill}>{item.status}</Text>
          </View>
          <Text style={styles.muted}>
            IPC: {item.ipcId} · {new Date(item.createdAt).toLocaleString()}
          </Text>
          <Text>Propósito: {item.authorizationDetails.purpose?.text}</Text>
          {item.status !== "REVOCADO" && item.status !== "EXPIRADO" && (
            <Button title="Revocar" onPress={() => void revoke(item.id)} />
          )}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  card: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  row: { flexDirection: "row", justifyContent: "space-between" },
  id: { fontWeight: "700" },
  pill: { color: "#166534", fontWeight: "600" },
  muted: { color: "#64748b", marginVertical: 4 },
});
