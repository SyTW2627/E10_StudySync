import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockAprobar = vi.fn();
const mockRechazar = vi.fn();

vi.mock('@/lib/admin/requests-actions', () => ({
  aprobarSolicitud: (...args: unknown[]) => mockAprobar(...args),
  rechazarSolicitud: (...args: unknown[]) => mockRechazar(...args),
}));

import AdminSolicitudesClient from '@/components/admin/AdminRequest';

type Solicitud = {
  id: string;
  user_id: string;
  estado: 'pendiente' | 'aprobada' | 'rechazada';
  created_at: string;
  perfiles: { nombre: string | null } | null;
};

function mkSolicitud(overrides: Partial<Solicitud> = {}): Solicitud {
  return {
    id: 's1',
    user_id: 'u1',
    estado: 'pendiente',
    created_at: '2024-03-15T10:00:00Z',
    perfiles: { nombre: 'Ana García' },
    ...overrides,
  };
}

beforeEach(() => {
  mockAprobar.mockReset();
  mockRechazar.mockReset();
  mockAprobar.mockResolvedValue({ error: null });
  mockRechazar.mockResolvedValue({ error: null });
});

describe('AdminSolicitudesClient', () => {
  describe('estructura general', () => {
    it('muestra el título y subtítulo del panel', () => {
      render(<AdminSolicitudesClient solicitudes={[]} />);
      expect(screen.getByRole('heading', { name: 'Panel de administración' })).toBeTruthy();
      expect(screen.getByText('Gestiona las solicitudes para convertirse en profesor')).toBeTruthy();
    });

    it('muestra las tres pestañas con sus etiquetas', () => {
      render(<AdminSolicitudesClient solicitudes={[]} />);
      expect(screen.getByRole('button', { name: /Pendientes/ })).toBeTruthy();
      expect(screen.getByRole('button', { name: /Aprobadas/ })).toBeTruthy();
      expect(screen.getByRole('button', { name: /Rechazadas/ })).toBeTruthy();
    });

    it('la pestaña activa por defecto es Pendientes', () => {
      render(<AdminSolicitudesClient solicitudes={[]} />);
      expect(screen.getByRole('button', { name: /Pendientes/ }).className).toContain('bg-background');
      expect(screen.getByRole('button', { name: /Aprobadas/ }).className).not.toContain('bg-background');
      expect(screen.getByRole('button', { name: /Rechazadas/ }).className).not.toContain('bg-background');
    });
  });

  describe('contadores de pestaña', () => {
    it('muestra el recuento de pendientes cuando hay más de cero', () => {
      const solicitudes = [mkSolicitud(), mkSolicitud({ id: 's2' })];
      render(<AdminSolicitudesClient solicitudes={solicitudes} />);
      expect(screen.getByText('2')).toBeTruthy();
    });

    it('no muestra recuento en las pestañas cuando el recuento es cero', () => {
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud()]} />);
      expect(screen.getByText('1')).toBeTruthy();
      expect(screen.queryByText('0')).toBeNull();
    });

    it('muestra recuento individual por estado', () => {
      const solicitudes = [
        mkSolicitud({ id: 's1', estado: 'pendiente' }),
        mkSolicitud({ id: 's2', estado: 'aprobada' }),
        mkSolicitud({ id: 's3', estado: 'aprobada' }),
        mkSolicitud({ id: 's4', estado: 'rechazada' }),
      ];
      render(<AdminSolicitudesClient solicitudes={solicitudes} />);
      const btnPendientes = screen.getByRole('button', { name: /Pendientes/ });
      const btnAprobadas  = screen.getByRole('button', { name: /Aprobadas/ });
      expect(btnPendientes.textContent).toContain('1');
      expect(btnAprobadas.textContent).toContain('2');
    });
  });

  describe('estado vacío', () => {
    it('en Pendientes vacío muestra emoji 🎉 y mensaje específico', () => {
      render(<AdminSolicitudesClient solicitudes={[]} />);
      expect(screen.getByText('🎉')).toBeTruthy();
      expect(screen.getByText('No hay solicitudes pendientes')).toBeTruthy();
    });

    it('en Aprobadas vacío muestra "—" y el mensaje correcto', async () => {
      const u = userEvent.setup();
      render(<AdminSolicitudesClient solicitudes={[]} />);
      await u.click(screen.getByRole('button', { name: /Aprobadas/ }));
      expect(screen.getByText('—')).toBeTruthy();
      expect(screen.getByText('No hay solicitudes aprobadas aún')).toBeTruthy();
    });

    it('en Rechazadas vacío muestra "—" y el mensaje correcto', async () => {
      const u = userEvent.setup();
      render(<AdminSolicitudesClient solicitudes={[]} />);
      await u.click(screen.getByRole('button', { name: /Rechazadas/ }));
      expect(screen.getByText('—')).toBeTruthy();
      expect(screen.getByText('No hay solicitudes rechazadas aún')).toBeTruthy();
    });
  });

  describe('filtrado por pestaña', () => {
    const solicitudes: Solicitud[] = [
      { id: 's1', user_id: 'u1', estado: 'pendiente',  created_at: '2024-01-01T00:00:00Z', perfiles: { nombre: 'Pendiente Uno' } },
      { id: 's2', user_id: 'u2', estado: 'aprobada',   created_at: '2024-01-02T00:00:00Z', perfiles: { nombre: 'Aprobado Uno' } },
      { id: 's3', user_id: 'u3', estado: 'rechazada',  created_at: '2024-01-03T00:00:00Z', perfiles: { nombre: 'Rechazado Uno' } },
    ];

    it('la pestaña Pendientes solo muestra solicitudes pendientes', () => {
      render(<AdminSolicitudesClient solicitudes={solicitudes} />);
      expect(screen.getByText('Pendiente Uno')).toBeTruthy();
      expect(screen.queryByText('Aprobado Uno')).toBeNull();
      expect(screen.queryByText('Rechazado Uno')).toBeNull();
    });

    it('al pulsar Aprobadas solo se muestran las aprobadas', async () => {
      const u = userEvent.setup();
      render(<AdminSolicitudesClient solicitudes={solicitudes} />);
      await u.click(screen.getByRole('button', { name: /Aprobadas/ }));
      expect(screen.getByText('Aprobado Uno')).toBeTruthy();
      expect(screen.queryByText('Pendiente Uno')).toBeNull();
      expect(screen.queryByText('Rechazado Uno')).toBeNull();
    });

    it('al pulsar Rechazadas solo se muestran las rechazadas', async () => {
      const u = userEvent.setup();
      render(<AdminSolicitudesClient solicitudes={solicitudes} />);
      await u.click(screen.getByRole('button', { name: /Rechazadas/ }));
      expect(screen.getByText('Rechazado Uno')).toBeTruthy();
      expect(screen.queryByText('Pendiente Uno')).toBeNull();
      expect(screen.queryByText('Aprobado Uno')).toBeNull();
    });
  });

  describe('TarjetaSolicitud — visualización', () => {
    it('muestra el nombre del perfil del solicitante', () => {
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud()]} />);
      expect(screen.getByText('Ana García')).toBeTruthy();
    });

    it('si perfiles es null muestra "Usuario desconocido"', () => {
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud({ perfiles: null })]} />);
      expect(screen.getByText('Usuario desconocido')).toBeTruthy();
    });

    it('si nombre es null muestra "Usuario desconocido"', () => {
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud({ perfiles: { nombre: null } })]} />);
      expect(screen.getByText('Usuario desconocido')).toBeTruthy();
    });

    it('el avatar muestra la primera letra del nombre en mayúscula', () => {
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud({ perfiles: { nombre: 'carlos' } })]} />);
      expect(screen.getByText('C')).toBeTruthy();
    });

    it('la inicial de "Usuario desconocido" es "U"', () => {
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud({ perfiles: null })]} />);
      expect(screen.getByText('U')).toBeTruthy();
    });

    it('muestra el prefijo "Solicitado el" con la fecha', () => {
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud()]} />);
      expect(screen.getByText(/Solicitado el/)).toBeTruthy();
    });
  });

  describe('TarjetaSolicitud — según estado', () => {
    it('una solicitud pendiente muestra los botones Aprobar y Rechazar', () => {
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud({ estado: 'pendiente' })]} />);
      expect(screen.getByTitle('Aprobar solicitud')).toBeTruthy();
      expect(screen.getByTitle('Rechazar solicitud')).toBeTruthy();
    });

    it('una solicitud aprobada muestra el badge "Aprobado" sin botones de acción', async () => {
      const u = userEvent.setup();
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud({ estado: 'aprobada' })]} />);
      await u.click(screen.getByRole('button', { name: /Aprobadas/ }));
      expect(screen.getByText('Aprobado')).toBeTruthy();
      expect(screen.queryByTitle('Aprobar solicitud')).toBeNull();
      expect(screen.queryByTitle('Rechazar solicitud')).toBeNull();
    });

    it('una solicitud rechazada muestra el badge "Rechazado" sin botones de acción', async () => {
      const u = userEvent.setup();
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud({ estado: 'rechazada' })]} />);
      await u.click(screen.getByRole('button', { name: /Rechazadas/ }));
      expect(screen.getByText('Rechazado')).toBeTruthy();
      expect(screen.queryByTitle('Aprobar solicitud')).toBeNull();
      expect(screen.queryByTitle('Rechazar solicitud')).toBeNull();
    });
  });

  describe('acciones — aprobar', () => {
    it('llama a aprobarSolicitud con el id y user_id correctos', async () => {
      const u = userEvent.setup();
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud({ id: 'sol-1', user_id: 'usr-1' })]} />);
      await u.click(screen.getByTitle('Aprobar solicitud'));
      expect(mockAprobar).toHaveBeenCalledWith('sol-1', 'usr-1');
    });

    it('tras aprobar con éxito la tarjeta desaparece de Pendientes', async () => {
      const u = userEvent.setup();
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud()]} />);
      await u.click(screen.getByTitle('Aprobar solicitud'));
      await waitFor(() =>
        expect(screen.getByText('No hay solicitudes pendientes')).toBeTruthy(),
      );
    });

    it('tras aprobar con éxito la tarjeta aparece en la pestaña Aprobadas', async () => {
      const u = userEvent.setup();
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud()]} />);
      await u.click(screen.getByTitle('Aprobar solicitud'));
      await waitFor(() => expect(screen.queryByTitle('Aprobar solicitud')).toBeNull());
      await u.click(screen.getByRole('button', { name: /Aprobadas/ }));
      expect(screen.getByText('Ana García')).toBeTruthy();
    });

    it('si aprobarSolicitud devuelve error la tarjeta permanece en Pendientes', async () => {
      mockAprobar.mockResolvedValue({ error: 'Error del servidor' });
      const u = userEvent.setup();
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud()]} />);
      await u.click(screen.getByTitle('Aprobar solicitud'));
      await waitFor(() =>
        expect(screen.getByTitle('Aprobar solicitud')).not.toBeDisabled(),
      );
      expect(screen.getByText('Ana García')).toBeTruthy();
    });
  });

  describe('acciones — rechazar', () => {
    it('llama a rechazarSolicitud con el id correcto', async () => {
      const u = userEvent.setup();
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud({ id: 'sol-2' })]} />);
      await u.click(screen.getByTitle('Rechazar solicitud'));
      expect(mockRechazar).toHaveBeenCalledWith('sol-2');
    });

    it('tras rechazar con éxito la tarjeta desaparece de Pendientes', async () => {
      const u = userEvent.setup();
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud()]} />);
      await u.click(screen.getByTitle('Rechazar solicitud'));
      await waitFor(() =>
        expect(screen.getByText('No hay solicitudes pendientes')).toBeTruthy(),
      );
    });

    it('tras rechazar con éxito la tarjeta aparece en la pestaña Rechazadas', async () => {
      const u = userEvent.setup();
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud()]} />);
      await u.click(screen.getByTitle('Rechazar solicitud'));
      await waitFor(() => expect(screen.queryByTitle('Rechazar solicitud')).toBeNull());
      await u.click(screen.getByRole('button', { name: /Rechazadas/ }));
      expect(screen.getByText('Ana García')).toBeTruthy();
    });

    it('si rechazarSolicitud devuelve error la tarjeta permanece en Pendientes', async () => {
      mockRechazar.mockResolvedValue({ error: 'Error del servidor' });
      const u = userEvent.setup();
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud()]} />);
      await u.click(screen.getByTitle('Rechazar solicitud'));
      await waitFor(() =>
        expect(screen.getByTitle('Rechazar solicitud')).not.toBeDisabled(),
      );
      expect(screen.getByText('Ana García')).toBeTruthy();
    });
  });

  describe('estado de carga', () => {
    it('los botones se deshabilitan mientras la acción está en curso', async () => {
      let resolve: (v: { error: null }) => void;
      mockAprobar.mockReturnValue(
        new Promise<{ error: null }>((res) => { resolve = res; }),
      );
      const u = userEvent.setup();
      render(<AdminSolicitudesClient solicitudes={[mkSolicitud()]} />);

      void u.click(screen.getByTitle('Aprobar solicitud'));

      await waitFor(() =>
        expect(screen.getByTitle('Aprobar solicitud')).toBeDisabled(),
      );
      expect(screen.getByTitle('Rechazar solicitud')).toBeDisabled();

      resolve!({ error: null });
      await waitFor(() => expect(screen.queryByTitle('Aprobar solicitud')).toBeNull());
    });
  });

  describe('múltiples solicitudes', () => {
    it('muestra todas las solicitudes pendientes a la vez', () => {
      const solicitudes = [
        mkSolicitud({ id: 's1', perfiles: { nombre: 'Usuario A' } }),
        mkSolicitud({ id: 's2', perfiles: { nombre: 'Usuario B' } }),
        mkSolicitud({ id: 's3', perfiles: { nombre: 'Usuario C' } }),
      ];
      render(<AdminSolicitudesClient solicitudes={solicitudes} />);
      expect(screen.getByText('Usuario A')).toBeTruthy();
      expect(screen.getByText('Usuario B')).toBeTruthy();
      expect(screen.getByText('Usuario C')).toBeTruthy();
    });

    it('aprobar una tarjeta no afecta a las demás', async () => {
      const u = userEvent.setup();
      const solicitudes = [
        mkSolicitud({ id: 's1', perfiles: { nombre: 'Usuario A' } }),
        mkSolicitud({ id: 's2', perfiles: { nombre: 'Usuario B' } }),
      ];
      render(<AdminSolicitudesClient solicitudes={solicitudes} />);

      await u.click(screen.getAllByTitle('Aprobar solicitud')[0]);

      await waitFor(() =>
        expect(screen.getAllByTitle('Aprobar solicitud')).toHaveLength(1),
      );
      expect(screen.getByText('Usuario B')).toBeTruthy();
    });
  });
});
