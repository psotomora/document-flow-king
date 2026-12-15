import { useCallback, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useApp } from "@/contexto/AppContexto";
import type { Moneda } from "@/data/tipos";
import { api, hayApi } from "@/lib/api";
import type { RubroPlantilla } from "@/lib/plantilla-gastos";
import { mesesDesde, type RubroGasto } from "@/lib/proyeccion-gastos";

/** Datos de demostración: viven en memoria mientras la pestaña esté abierta. */
let almacenDemo: RubroGasto[] | null = null;
let consecutivoDemo = 0;

function semillaDemo(companiaId: string, inicio: string): RubroGasto[] {
  const meses = mesesDesde(inicio, 12);
  const rubro = (nombre: string, monto: (i: number) => number, orden: number): RubroGasto => ({
    id: `demo-${++consecutivoDemo}`,
    companiaId,
    nombre,
    moneda: "USD",
    orden,
    montos: Object.fromEntries(meses.map((m, i) => [m, monto(i)])),
  });
  return [
    rubro("ALQUILER DE OFICINAS", () => 850, 1),
    rubro("PLANILLAS", () => 6200, 2),
    rubro("CARGAS SOCIALES", () => 1546.13, 3),
    rubro("SUSCRIPCIONES EN LA NUBE", () => 1850, 4),
    rubro("AGUINALDOS", (i) => (i === 0 ? 5946.66 : 0), 5),
    rubro("SERVICIOS PROFESIONALES", () => 3150, 6),
  ];
}

export interface ResultadoImportacion {
  creados: number;
  actualizados: number;
}

/** Rubros y montos de gasto: API en modo conectado, memoria en demostración. */
export function useProyeccionGastos() {
  const { modoApi, usuario, companias, hoy } = useApp();
  const conApi = modoApi && hayApi();
  const cliente = useQueryClient();
  const clave = ["proyeccion-gastos", usuario.id];
  const consulta = useQuery({
    queryKey: clave,
    enabled: conApi,
    queryFn: () => api<{ rubros: RubroGasto[] }>("/proyeccion-gastos").then((r) => r.rubros),
  });

  const [demo, setDemo] = useState<RubroGasto[]>(() => {
    if (!almacenDemo) almacenDemo = semillaDemo(companias[0]?.id ?? "", hoy.slice(0, 7));
    return almacenDemo;
  });
  const cambiarDemo = useCallback((cambio: (previo: RubroGasto[]) => RubroGasto[]) => {
    almacenDemo = cambio(almacenDemo ?? []);
    setDemo(almacenDemo);
  }, []);

  const enviar = async <T,>(ruta: string, metodo: string, cuerpo?: unknown): Promise<T | null> => {
    try {
      const respuesta = await api<T>(ruta, { metodo, cuerpo });
      await cliente.invalidateQueries({ queryKey: clave });
      return respuesta;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo guardar el cambio");
      return null;
    }
  };

  const duplicado = (companiaId: string, nombre: string, excluir?: string) =>
    (almacenDemo ?? []).some(
      (r) => r.companiaId === companiaId && r.id !== excluir && r.nombre.toUpperCase() === nombre.toUpperCase(),
    );

  return {
    rubros: conApi ? (consulta.data ?? []) : demo,
    cargando: conApi && consulta.isPending,
    error: conApi && consulta.error ? consulta.error.message : null,

    agregarRubro: async (companiaId: string, nombre: string, moneda: Moneda): Promise<boolean> => {
      if (conApi) return (await enviar("/proyeccion-gastos/rubros", "POST", { companiaId, nombre, moneda })) !== null;
      if (duplicado(companiaId, nombre)) {
        toast.error("Ya existe un rubro con ese nombre en la compañía.");
        return false;
      }
      cambiarDemo((p) => [
        ...p,
        { id: `demo-${++consecutivoDemo}`, companiaId, nombre, moneda, orden: p.length + 1, montos: {} },
      ]);
      return true;
    },

    cambiarRubro: async (id: string, nombre: string, moneda: Moneda): Promise<boolean> => {
      if (conApi) return (await enviar(`/proyeccion-gastos/rubros/${id}`, "PUT", { nombre, moneda })) !== null;
      const actual = (almacenDemo ?? []).find((r) => r.id === id);
      if (actual && duplicado(actual.companiaId, nombre, id)) {
        toast.error("Ya existe un rubro con ese nombre en la compañía.");
        return false;
      }
      cambiarDemo((p) => p.map((r) => (r.id === id ? { ...r, nombre, moneda } : r)));
      return true;
    },

    eliminarRubro: async (id: string): Promise<boolean> => {
      if (conApi) return (await enviar(`/proyeccion-gastos/rubros/${id}`, "DELETE")) !== null;
      cambiarDemo((p) => p.filter((r) => r.id !== id));
      return true;
    },

    /** periodos: los meses que reciben el monto (el primero es el editado). */
    ajustarMonto: async (id: string, periodos: string[], monto: number): Promise<boolean> => {
      const primero = periodos[0];
      const ultimo = periodos[periodos.length - 1];
      if (!primero || !ultimo) return false;
      if (conApi)
        return (
          (await enviar(`/proyeccion-gastos/rubros/${id}/montos`, "PUT", {
            periodo: primero,
            monto,
            ...(periodos.length > 1 ? { hastaPeriodo: ultimo } : {}),
          })) !== null
        );
      cambiarDemo((p) =>
        p.map((r) =>
          r.id === id ? { ...r, montos: { ...r.montos, ...Object.fromEntries(periodos.map((m) => [m, monto])) } } : r,
        ),
      );
      return true;
    },

    importar: async (
      companiaId: string,
      moneda: Moneda,
      plantilla: RubroPlantilla[],
    ): Promise<ResultadoImportacion | null> => {
      if (conApi)
        return enviar<ResultadoImportacion>("/proyeccion-gastos/importar", "POST", {
          companiaId,
          moneda,
          rubros: plantilla.map((r) => ({
            nombre: r.nombre,
            montos: Object.entries(r.montos).map(([periodo, monto]) => ({ periodo, monto })),
          })),
        });
      let creados = 0;
      let actualizados = 0;
      cambiarDemo((previo) => {
        const lista = [...previo];
        for (const fila of plantilla) {
          const i = lista.findIndex(
            (r) => r.companiaId === companiaId && r.nombre.toUpperCase() === fila.nombre.toUpperCase(),
          );
          const existente = lista[i];
          if (existente) {
            actualizados++;
            lista[i] = { ...existente, moneda, montos: { ...existente.montos, ...fila.montos } };
          } else {
            creados++;
            lista.push({
              id: `demo-${++consecutivoDemo}`,
              companiaId,
              nombre: fila.nombre,
              moneda,
              orden: lista.length + 1,
              montos: { ...fila.montos },
            });
          }
        }
        return lista;
      });
      return { creados, actualizados };
    },
  };
}
