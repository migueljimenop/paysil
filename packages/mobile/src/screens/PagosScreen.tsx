import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Button,
  StyleSheet,
  ScrollView,
  Alert,
} from "react-native";
import * as Linking from "expo-linking";
import type { PaymentInitiationResponse } from "@paysil/shared";
import { api } from "../lib/api";

/**
 * Flujo de pago con redirect flow: el usuario es enviado al banco (IPC) para
 * autorizar y la app vuelve vía deep link con el `code`.
 */
export function PagosScreen() {
  const [ipcId, setIpcId] = useState("sim-a");
  const [amount, setAmount] = useState("15000.00");
  const [debtorAccount, setDebtorAccount] = useState("001-00012345-6");
  const [creditorAccount, setCreditorAccount] = useState("002-00098765-4");
  const [purpose, setPurpose] = useState(
    "Autorizo a Portal SFA a iniciar pagos desde mi cuenta."
  );
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PaymentInitiationResponse | null>(null);

  async function start() {
    setBusy(true);
    try {
      const details = {
        type: "openbanking_payment_initiation" as const,
        paymentType: "PAYMENT_SINGLE" as const,
        debtorAccount: { schemeName: "CL" as const, identification: debtorAccount },
        creditorAccount: { schemeName: "CL" as const, identification: creditorAccount },
        purpose: { text: purpose },
      };
      const auth = await api.authorize(ipcId, details);
      // Guardamos el borrador para completar al volver del banco.
      globalThis.__draft = {
        consentId: auth.consentId,
        ipcId,
        amount,
        debtorAccount,
        creditorAccount,
      };
      // Redirect flow hacia el banco de origen.
      await Linking.openURL(auth.authorizeUrl);
    } catch (e) {
      Alert.alert("Error", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function complete(code: string, consentId: string) {
    const d = globalThis.__draft;
    if (!d) return;
    try {
      const r = await api.executePayment({
        ipcId: d.ipcId,
        consentId,
        code,
        debtorAccount: { schemeName: "CL", identification: d.debtorAccount },
        creditorAccount: { schemeName: "CL", identification: d.creditorAccount },
        amount: { amount: d.amount, currency: "CLP" },
        paymentType: "PAYMENT_SINGLE",
        idempotencyKey: crypto.randomUUID(),
      });
      setResult(r);
    } catch (e) {
      Alert.alert("Error", (e as Error).message);
    }
  }

  // En una app real, el deep link `portalsfa://redirect?...` se enruta aquí.
  // (Simulador de deep link: se puede invocar desde el navegador de dev.)
  Linking.addEventListener("url", ({ url }) => {
    const parsed = Linking.parse(url);
    if (parsed.queryParams?.code && parsed.queryParams?.consentId) {
      void complete(
        String(parsed.queryParams.code),
        String(parsed.queryParams.consentId)
      );
    }
  });

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Nuevo pago (TEF)</Text>

      {result && (
        <View style={styles.success}>
          <Text>Pago iniciado: {result.paymentId} · {result.status}</Text>
        </View>
      )}

      <Text style={styles.label}>Cuenta de origen</Text>
      <TextInput
        style={styles.input}
        value={debtorAccount}
        onChangeText={setDebtorAccount}
      />

      <Text style={styles.label}>Cuenta de destino</Text>
      <TextInput
        style={styles.input}
        value={creditorAccount}
        onChangeText={setCreditorAccount}
      />

      <Text style={styles.label}>Monto (CLP)</Text>
      <TextInput
        style={styles.input}
        value={amount}
        onChangeText={setAmount}
        keyboardType="numeric"
      />

      <Text style={styles.label}>Propósito (máx. 300 caracteres)</Text>
      <TextInput
        style={[styles.input, styles.multiline]}
        value={purpose}
        onChangeText={setPurpose}
        maxLength={300}
        multiline
      />

      <Button
        title={busy ? "Redirigiendo al banco..." : "Autorizar y pagar"}
        disabled={busy}
        onPress={() => void start()}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  title: { fontSize: 20, fontWeight: "700", marginBottom: 12 },
  label: { fontSize: 13, fontWeight: "600", marginTop: 12, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 6,
    padding: 10,
  },
  multiline: { height: 70, textAlignVertical: "top" },
  success: {
    backgroundColor: "#dcfce7",
    padding: 12,
    borderRadius: 6,
    marginBottom: 8,
  },
});
