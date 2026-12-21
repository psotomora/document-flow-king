/* Privilegio asignable para editar pagos recibidos. Superadmin se resuelve
   en cada petición, sin conceder automáticamente el privilegio a administradores. */
IF COL_LENGTH('flujo.Usuario', 'EditarPagosRecibidos') IS NULL
    ALTER TABLE flujo.Usuario ADD EditarPagosRecibidos BIT NOT NULL
        CONSTRAINT DF_Usuario_EditarPagosRecibidos DEFAULT (0) WITH VALUES;
GO
