import { useState } from "react";
import { Landmark } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { filtrarPorCompania, useApp } from "@/contexto/AppContexto";
import type { Moneda } from "@/data/tipos";
import { MAX_REFERENCIA_PAGO } from "@/lib/referencias-pago";

/** Depósito: crédito a una cuenta bancaria sin factura asociada. */
export function DialogoDeposito() {
  const { bancos, companiaActiva, agregarPago, hoy } = useApp();
  const cuentas = filtrarPorCompania(bancos, companiaActiva).filter((b) => b.activo);
  const [abierto, setAbierto] = useState(false);
  const [bancoId, setBancoId] = useState("");
  const [moneda, setMoneda] = useState<Moneda>("USD");
  const [fecha, setFecha] = useState(hoy);
  const [monto, setMonto] = useState("");
  const [referencia, setReferencia] = useState("");
  const [guardando, setGuardando] = useState(false);

  const abrir = (v: boolean) => {
    setAbierto(v);
    if (v) {
      setBancoId(cuentas[0]?.id ?? "");
      setFecha(hoy);
      setMonto("");
      setReferencia("");
    }
  };

  const guardar = async () => {
    const valor = Number(monto);
    if (!bancoId) { toast.error("Seleccione la cuenta bancaria."); return; }
    if (!(valor > 0)) { toast.error("Indique un monto mayor que cero."); return; }
    if (!fecha) { toast.error("Indique la fecha."); return; }
    setGuardando(true);
    const ok = await agregarPago({
      facturaId: "",
      bancoId,
      fecha,
      moneda,
      monto: valor,
      metodo: "Depósito",
      referencia: referencia.trim() || undefined,
      aplicaFactura: false,
    });
    setGuardando(false);
    if (ok) {
      toast.success("Depósito registrado");
      setAbierto(false);
    }
  };

  return (
    <Dialog open={abierto} onOpenChange={abrir}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <Landmark className="size-4" /> Depósito
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar depósito</DialogTitle>
          <DialogDescription>Crédito a una cuenta bancaria sin factura asociada.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="space-y-1.5">
            <Label>Cuenta bancaria</Label>
            <Select value={bancoId} onValueChange={setBancoId}>
              <SelectTrigger aria-label="Cuenta bancaria"><SelectValue placeholder="Seleccione" /></SelectTrigger>
              <SelectContent>
                {cuentas.map((b) => (
                  <SelectItem key={b.id} value={b.id}>{b.nombre}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Moneda</Label>
              <Select value={moneda} onValueChange={(v) => setMoneda(v as Moneda)}>
                <SelectTrigger aria-label="Moneda"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="USD">USD</SelectItem>
                  <SelectItem value="CRC">CRC</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dep-fecha">Fecha</Label>
              <Input id="dep-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dep-monto">Monto</Label>
            <Input id="dep-monto" type="number" min="0" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dep-ref">Referencia</Label>
            <Input id="dep-ref" maxLength={MAX_REFERENCIA_PAGO} aria-describedby="dep-ref-ayuda" value={referencia} onChange={(e) => setReferencia(e.target.value)} />
            <p id="dep-ref-ayuda" className="text-xs text-muted-foreground">Máximo {MAX_REFERENCIA_PAGO} caracteres ({referencia.length}/{MAX_REFERENCIA_PAGO}).</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setAbierto(false)}>Cancelar</Button>
          <Button onClick={guardar} disabled={guardando}>Registrar depósito</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
