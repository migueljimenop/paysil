import Link from "next/link";

export default function HomePage() {
  return (
    <div>
      <h1>Portal SFA</h1>
      <p className="muted">
        Proveedor de Servicios de Iniciación de Pagos (PSIP) · NCG N°514 / Ley
        Fintec 21.521. Sandbox interno (Fase 1).
      </p>
      <div className="card">
        <h3>Iniciar una Transferencia Electrónica de Fondos (TEF)</h3>
        <p>
          El flujo redirige al banco de origen (IPC), el titular autoriza un
          consentimiento con <code>purpose</code> en español, y Portal SFA
          solicita la ejecución del pago a través de la API del banco. El
          sistema nunca ve ni custodia las credenciales bancarias.
        </p>
        <Link href="/pagos">
          <button>Iniciar pago</button>
        </Link>
      </div>
      <div className="card">
        <h3>Panel de consentimientos</h3>
        <p>
          Consulta y revoca los consentimientos (estados Pendiente / Rechazado /
          Autorizado / Revocado / Expirado).
        </p>
        <Link href="/consentimientos">
          <button>Ver panel</button>
        </Link>
      </div>
      <div className="card">
        <h3>Historial de transferencias</h3>
        <p>Consulta el estado de tus pagos iniciados.</p>
        <Link href="/historial">
          <button>Ver historial</button>
        </Link>
      </div>
    </div>
  );
}
