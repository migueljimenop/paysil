import { View, Text, StyleSheet } from "react-native";

export function HistorialScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Historial de transferencias</Text>
      <Text style={styles.muted}>
        El historial completo se persiste en producción. Consulta el estado de
        tus pagos a través de la API del gateway.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  title: { fontSize: 20, fontWeight: "700", marginBottom: 8 },
  muted: { color: "#64748b" },
});
