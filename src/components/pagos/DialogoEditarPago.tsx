import { useState } from "react";
import { toast } from "sonner";
import { useApp } from "@/contexto/AppContexto";
import type { Moneda, Pago } from "@/data/tipos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MAX_REFERENCIA_PAGO } from "@/lib/referencias-pago";

export function DialogoEditarPago({ pago, cerrar }: { pago: Pago; cerrar: () => void }) {
  const { bancos, facturasCalculadas, actualizarPago } = useApp();
  const factura = facturasCalculadas.find((f) => f.id === pago.facturaId);
  const origen = bancos.find((b) => b.id === pago.bancoId);
  const [fecha, setFecha] = useState(pago.fecha);
  const [bancoId, setBancoId] = useState(pago.bancoId);
  const [monto, setMonto] = useState(String(pago.monto));
  const [moneda, setMoneda] = useState<Moneda>(pago.moneda);
  const [tc, setTc] = useState(String(pago.tipoCambioOperacion ?? ""));
  const [metodo, setMetodo] = useState(pago.metodo);
  const [referencia, setReferencia] = useState(pago.referencia ?? "");
  const [guardando, setGuardando] = useState(false);
  const guardar = async () => {
    if (!fecha || !bancoId || !(Number(monto) > 0) || !metodo.trim()) {
      toast.error("Indique fecha, banco, monto mayor que cero y método.");
      return;
    }
    if ((pago.facturaId && (factura && factura.moneda !== moneda || moneda !== pago.moneda)) && !(Number(tc) > 0)) {
      toast.error("Indique el tipo de cambio de la operación.");
      return;
    }
    setGuardando(true);
    try {
      const ok = await actualizarPago(pago.id, {
        fecha, bancoId, monto: Number(monto), moneda,
        tipoCambioOperacion: Number(tc) > 0 ? Number(tc) : undefined,
        metodo: pago.facturaId ? metodo.trim() : "Depósito", referencia,
      });
      if (ok) { toast.success("Pago actualizado"); cerrar(); }
    } finally { setGuardando(false); }
  };
  return <Dialog open onOpenChange={(open) => { if (!open && !guardando) cerrar(); }}>
    <DialogContent className="w-[calc(100vw-2rem)] max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>Editar pago recibido</DialogTitle>
        <DialogDescription>Modifique los datos del recibo. Se conserva la factura asociada y si el pago aplica a la factura o solo al banco.</DialogDescription>
      </DialogHeader>
      <p className="text-sm">{factura ? `Factura ${factura.numero} · ${factura.cliente}` : pago.facturaId ? `Factura ${pago.facturaId}` : "Depósito sin factura"} · {pago.aplicaFactura === false ? "Solo movimiento bancario" : "Aplica a factura"}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="ep-fecha">Fecha del pago</Label><Input id="ep-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="ep-banco">Banco receptor</Label><Select value={bancoId} onValueChange={setBancoId}><SelectTrigger id="ep-banco"><SelectValue /></SelectTrigger><SelectContent>{bancos.filter((b) => b.companiaId === origen?.companiaId && (b.activo || b.id === pago.bancoId)).map((b) => <SelectItem key={b.id} value={b.id}>{b.nombre}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1.5"><Label htmlFor="ep-monto">Monto</Label><Input id="ep-monto" type="number" min="0.01" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="ep-moneda">Moneda del pago</Label><Select value={moneda} onValueChange={(v) => setMoneda(v as Moneda)}><SelectTrigger id="ep-moneda"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="USD">USD</SelectItem><SelectItem value="CRC">CRC</SelectItem></SelectContent></Select></div>
        {pago.facturaId ? <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="ep-tc">Tipo de cambio de la operación</Label><Input id="ep-tc" type="number" min="0" step="0.0001" value={tc} onChange={(e) => setTc(e.target.value)} /></div> : null}
        <div className="space-y-1.5"><Label htmlFor="ep-metodo">Método</Label><Input id="ep-metodo" maxLength={50} disabled={!pago.facturaId} value={metodo} onChange={(e) => setMetodo(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="ep-ref">Referencia</Label><Input id="ep-ref" maxLength={MAX_REFERENCIA_PAGO} value={referencia} onChange={(e) => setReferencia(e.target.value)} /><p className="text-xs text-muted-foreground">{referencia.length}/{MAX_REFERENCIA_PAGO} caracteres</p></div>
      </div>
      <DialogFooter><Button variant="outline" disabled={guardando} onClick={cerrar}>Cancelar</Button><Button disabled={guardando} onClick={guardar}>{guardando ? "Guardando…" : "Guardar cambios"}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
