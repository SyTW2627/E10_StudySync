// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getUserMock = vi.fn();
const ilikePerfilesMock = vi.fn();
const limitPerfilesMock = vi.fn();
const maybeSingleAmistadMock = vi.fn();
const insertAmistadMock = vi.fn();
const deleteAmistadMock = vi.fn();
const deleteEqMock = vi.fn();

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: { getUser: getUserMock },
    from: (tabla: string) => {
      if (tabla === 'perfiles') {
        return {
          select: () => ({
            ilike: (...args: unknown[]) => {
              ilikePerfilesMock(...args);
              return { limit: limitPerfilesMock };
            },
          }),
        };
      }
      return {
        select: () => ({
          or: () => ({
            maybeSingle: maybeSingleAmistadMock,
          }),
        }),
        insert: insertAmistadMock,
        delete: (...args: unknown[]) => {
          deleteAmistadMock(...args);
          return { eq: deleteEqMock };
        },
      };
    },
  }),
}));

import ModalInvitarAmigo from '@/components/dashboard/ModalInvitarAmigo';

beforeEach(() => {
  vi.clearAllMocks();
  getUserMock.mockResolvedValue({ data: { user: { id: 'u-1' } } });
  limitPerfilesMock.mockResolvedValue({
    data: [{ id: 'u-2', nombre: 'gabrieltest', avatar_url: 'https://img.test/g.png' }],
    error: null,
  });
  maybeSingleAmistadMock.mockResolvedValue({ data: null, error: null });
  insertAmistadMock.mockResolvedValue({ error: null });
  deleteEqMock.mockResolvedValue({ error: null });
});

afterEach(() => cleanup());

describe('ModalInvitarAmigo', () => {
  it('no renderiza nada cuando abierto es false', () => {
    const { container } = render(
      <ModalInvitarAmigo abierto={false} onCerrar={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('cierra al pulsar Escape, el botón de cerrar o el fondo, pero no al pulsar dentro del diálogo', async () => {
    const u = userEvent.setup();
    const onCerrar = vi.fn();

    const { container } = render(
      <ModalInvitarAmigo abierto={true} onCerrar={onCerrar} />
    );

    await u.click(screen.getByRole('dialog'));
    expect(onCerrar).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onCerrar).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCerrar).toHaveBeenCalledTimes(1);

    await u.click(screen.getByRole('button', { name: 'Cerrar ventana' }));
    expect(onCerrar).toHaveBeenCalledTimes(2);

    await u.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onCerrar).toHaveBeenCalledTimes(3);

    await u.click(container.firstChild as HTMLElement);
    expect(onCerrar).toHaveBeenCalledTimes(4);
  });

  it('valida que el nombre no quede vacío tras limpiar arrobas iniciales', async () => {
    const u = userEvent.setup();
    render(<ModalInvitarAmigo abierto={true} onCerrar={vi.fn()} />);

    await u.type(screen.getByLabelText('Nombre de usuario'), '@@@');
    await u.click(screen.getByRole('button', { name: 'Enviar solicitud' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Introduce un nombre de usuario.'
    );
    expect(getUserMock).not.toHaveBeenCalled();
  });

  it('muestra error si no hay sesión iniciada', async () => {
    const u = userEvent.setup();
    getUserMock.mockResolvedValueOnce({ data: { user: null } });

    render(<ModalInvitarAmigo abierto={true} onCerrar={vi.fn()} />);

    await u.type(screen.getByLabelText('Nombre de usuario'), 'gabrieltest');
    await u.click(screen.getByRole('button', { name: 'Enviar solicitud' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Debes iniciar sesión para enviar solicitudes.'
    );
  });

  it('envía una solicitud nueva, escapa comodines LIKE y limpia errores al volver a escribir', async () => {
    const u = userEvent.setup();
    const onSolicitudEnviada = vi.fn();

    render(
      <ModalInvitarAmigo
        abierto={true}
        onCerrar={vi.fn()}
        onSolicitudEnviada={onSolicitudEnviada}
      />
    );

    const input = screen.getByLabelText('Nombre de usuario');
    await u.type(input, '@gabriel_test%');
    limitPerfilesMock.mockResolvedValueOnce({
      data: [{ id: 'u-2', nombre: 'gabriel_test%', avatar_url: 'https://img.test/g.png' }],
      error: null,
    });

    await u.click(screen.getByRole('button', { name: 'Enviar solicitud' }));

    expect(ilikePerfilesMock).toHaveBeenCalledWith('nombre', 'gabriel\\_test\\%');
    expect(insertAmistadMock).toHaveBeenCalledWith({
      solicitante_id: 'u-1',
      receptor_id: 'u-2',
      estado: 'pendiente',
    });
    expect((await screen.findByRole('status')).textContent).toContain(
      'Solicitud de amistad enviada a @gabriel_test%.'
    );
    expect(onSolicitudEnviada).toHaveBeenCalledWith({
      id: 'u-2',
      nombre: 'gabriel_test%',
      avatar_url: 'https://img.test/g.png',
    });

    // Escribir de nuevo limpia el aviso de éxito
    await u.type(input, 'otro');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('gestiona errores al buscar perfil, usuario inexistente y auto-invitación', async () => {
    const u = userEvent.setup();
    render(<ModalInvitarAmigo abierto={true} onCerrar={vi.fn()} />);

    const input = screen.getByLabelText('Nombre de usuario');
    const submit = screen.getByRole('button', { name: 'Enviar solicitud' });

    // 1. Error en consulta a perfiles
    limitPerfilesMock.mockResolvedValueOnce({
      data: null,
      error: { message: 'DB error' },
    });
    await u.type(input, 'gabrieltest');
    await u.click(submit);
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Error al buscar el usuario. Inténtalo de nuevo.'
    );

    // 2. Usuario no encontrado
    limitPerfilesMock.mockResolvedValueOnce({ data: [], error: null });
    await u.click(submit);
    expect((await screen.findByRole('alert')).textContent).toContain(
      'No existe ningún usuario'
    );

    // 3. Auto-invitación
    limitPerfilesMock.mockResolvedValueOnce({
      data: [{ id: 'u-1', nombre: 'pablotest', avatar_url: null }],
      error: null,
    });
    await u.clear(input);
    await u.type(input, 'pablotest');
    await u.click(submit);
    expect((await screen.findByRole('alert')).textContent).toBe(
      'No puedes enviarte una solicitud de amistad a ti mismo.'
    );
  });

  it('gestiona relaciones previas: aceptada, pendiente enviada, pendiente recibida y rechazada', async () => {
    const u = userEvent.setup();
    const onSolicitudEnviada = vi.fn();
    render(
      <ModalInvitarAmigo
        abierto={true}
        onCerrar={vi.fn()}
        onSolicitudEnviada={onSolicitudEnviada}
      />
    );

    const input = screen.getByLabelText('Nombre de usuario');
    const submit = screen.getByRole('button', { name: 'Enviar solicitud' });
    await u.type(input, 'gabrieltest');

    // 1. Error al comprobar relación
    maybeSingleAmistadMock.mockResolvedValueOnce({
      data: null,
      error: { message: 'RLS error' },
    });
    await u.click(submit);
    expect((await screen.findByRole('alert')).textContent).toBe(
      'No se pudo comprobar el estado de amistad.'
    );

    // 2. Ya son amigos
    maybeSingleAmistadMock.mockResolvedValueOnce({
      data: { id: 'a-1', solicitante_id: 'u-1', receptor_id: 'u-2', estado: 'aceptada' },
      error: null,
    });
    await u.click(submit);
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Ya eres amigo/a de @gabrieltest.'
    );

    // 3. Solicitud pendiente enviada por mí
    maybeSingleAmistadMock.mockResolvedValueOnce({
      data: { id: 'a-1', solicitante_id: 'u-1', receptor_id: 'u-2', estado: 'pendiente' },
      error: null,
    });
    await u.click(submit);
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Ya tienes una solicitud pendiente con @gabrieltest.'
    );

    // 4. Solicitud pendiente enviada por el otro usuario
    maybeSingleAmistadMock.mockResolvedValueOnce({
      data: { id: 'a-1', solicitante_id: 'u-2', receptor_id: 'u-1', estado: 'pendiente' },
      error: null,
    });
    await u.click(submit);
    expect((await screen.findByRole('alert')).textContent).toContain(
      '@gabrieltest ya te envió una solicitud.'
    );

    // 5. Solicitud previamente rechazada -> falla el borrado de la antigua
    maybeSingleAmistadMock.mockResolvedValueOnce({
      data: { id: 'a-1', solicitante_id: 'u-2', receptor_id: 'u-1', estado: 'rechazada' },
      error: null,
    });
    deleteEqMock.mockResolvedValueOnce({ error: { message: 'Delete failed' } });
    await u.click(submit);
    expect((await screen.findByRole('alert')).textContent).toBe(
      'No se pudo enviar la solicitud de amistad.'
    );

    // 6. Solicitud previamente rechazada -> se borra y se crea una nueva
    maybeSingleAmistadMock.mockResolvedValueOnce({
      data: { id: 'a-1', solicitante_id: 'u-2', receptor_id: 'u-1', estado: 'rechazada' },
      error: null,
    });
    deleteEqMock.mockResolvedValueOnce({ error: null });
    insertAmistadMock.mockClear();
    await u.click(submit);

    expect(deleteAmistadMock).toHaveBeenCalled();
    expect(deleteEqMock).toHaveBeenCalledWith('id', 'a-1');
    expect(insertAmistadMock).toHaveBeenCalledWith({
      solicitante_id: 'u-1',
      receptor_id: 'u-2',
      estado: 'pendiente',
    });
    expect(await screen.findByRole('status')).toBeTruthy();
    expect(onSolicitudEnviada).toHaveBeenCalledTimes(1);
  });

  it('muestra error si falla el insert en amistades y evita envíos duplicados mientras está enviando', async () => {
    const u = userEvent.setup();
    let resolverInsert!: (v: { error: { message: string } }) => void;
    insertAmistadMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolverInsert = resolve;
        })
    );

    render(<ModalInvitarAmigo abierto={true} onCerrar={vi.fn()} />);

    const input = screen.getByLabelText('Nombre de usuario');
    await u.type(input, 'gabrieltest');

    const form = input.closest('form')!;
    fireEvent.submit(form);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Enviando...' })).toBeTruthy()
    );

    // Segundo submit mientras enviando === true debe ignorarse
    fireEvent.submit(form);
    expect(insertAmistadMock).toHaveBeenCalledTimes(1);

    resolverInsert({ error: { message: '42501' } });
    expect((await screen.findByRole('alert')).textContent).toBe(
      'No se pudo enviar la solicitud de amistad.'
    );
  });
});