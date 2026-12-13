// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const rpcMock = vi.fn();
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    rpc: (...args: unknown[]) => rpcMock(...args),
  }),
}));

import { RoomCard, getCount, getPom, type PomodoroData, type SalaExplorar } from '@/components/salas/RoomCard';

const pomEstudio: PomodoroData = {
  fase: 'estudio',
  en_marcha: true,
  inicio_ts: null,
  segundos_transcurridos: 0,
  minutos_estudio: 25,
  minutos_descanso_corto: 5,
  minutos_descanso_largo: 15,
};
const pomDescanso = { ...pomEstudio, fase: 'descanso_corto' } as unknown as PomodoroData;

function crearSala(extra: Partial<SalaExplorar> = {}): SalaExplorar {
  return {
    id: 'sala-9',
    nombre: 'Repaso de cálculo',
    descripcion: 'Límites y derivadas',
    tipo: 'publica',
    limite_usuarios: 10,
    verificada: false,
    asignatura_id: 3,
    asignaturas: {
      id: 3,
      nombre: 'Cálculo',
      codigo: 'CAL101',
      grado_id: 1,
      grados: { id: 1, nombre: 'Matemáticas' },
    },
    participantes: [{ count: 4 }],
    pomodoro: pomEstudio,
    ...extra,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  rpcMock.mockResolvedValue({ error: null });
});

describe('getPom', () => {
  it('devuelve null si la sala no tiene pomodoro', () => {
    expect(getPom(crearSala({ pomodoro: null }))).toBeNull();
  });
  it('devuelve el objeto tal cual si no es una lista', () => {
    expect(getPom(crearSala({ pomodoro: pomEstudio }))).toBe(pomEstudio);
  });
  it('si es una lista, devuelve su primer elemento', () => {
    expect(getPom(crearSala({ pomodoro: [pomDescanso, pomEstudio] }))).toBe(pomDescanso);
  });
  it('si es una lista vacía, devuelve null', () => {
    expect(getPom(crearSala({ pomodoro: [] }))).toBeNull();
  });
});

describe('getCount', () => {
  it('devuelve el número de participantes', () => {
    expect(getCount(crearSala({ participantes: [{ count: 7 }] }))).toBe(7);
  });
  it('devuelve 0 si la lista está vacía o no existe', () => {
    expect(getCount(crearSala({ participantes: [] }))).toBe(0);
    expect(getCount(crearSala({ participantes: undefined as unknown as SalaExplorar['participantes'] }))).toBe(0);
  });
});

describe('RoomCard', () => {
  it('muestra código de asignatura, nombre, descripción y ocupación', () => {
    render(<RoomCard sala={crearSala()} />);
    expect(screen.getByText('Cálculo')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Repaso de cálculo' })).toBeInTheDocument();
    expect(screen.getByText('Límites y derivadas')).toBeInTheDocument();
    expect(screen.getByText('4/10')).toBeInTheDocument();
  });

  it('una sala pública se marca como «Pública»', () => {
    render(<RoomCard sala={crearSala({ tipo: 'publica' })} />);
    expect(screen.getByText('Pública')).toBeInTheDocument();
    expect(screen.queryByText('Privada')).toBeNull();
  });

  it('una sala privada se marca como «Privada»', () => {
    render(<RoomCard sala={crearSala({ tipo: 'privada' })} />);
    expect(screen.getByText('Privada')).toBeInTheDocument();
    expect(screen.queryByText('Pública')).toBeNull();
  });

  it('sin descripción no se muestra ningún párrafo de descripción', () => {
    const { container } = render(<RoomCard sala={crearSala({ descripcion: null })} />);
    expect(screen.queryByText('Límites y derivadas')).toBeNull();
    expect(container.querySelector('p')).toBeNull();
  });

  it('en fase de estudio aparece «Estudiando»', () => {
    render(<RoomCard sala={crearSala({ pomodoro: pomEstudio })} />);
    expect(screen.getByText('Estudiando')).toBeInTheDocument();
  });

  it('sin pomodoro también aparece «Estudiando»', () => {
    render(<RoomCard sala={crearSala({ pomodoro: null })} />);
    expect(screen.getByText('Estudiando')).toBeInTheDocument();
  });

  it('en fase de descanso aparece «Descansando» (pomodoro recibido como lista)', () => {
    render(<RoomCard sala={crearSala({ pomodoro: [pomDescanso] })} />);
    expect(screen.getByText('Descansando')).toBeInTheDocument();
    expect(screen.queryByText('Estudiando')).toBeNull();
  });

  it('si está llena aparece «Llena», aunque el pomodoro esté en descanso', () => {
    render(<RoomCard sala={crearSala({ participantes: [{ count: 10 }], pomodoro: pomDescanso })} />);
    expect(screen.getByText('Llena')).toBeInTheDocument();
    expect(screen.getByText('10/10')).toBeInTheDocument();
    expect(screen.queryByText('Descansando')).toBeNull();
  });

  it('el color de cabecera depende de la asignatura (cíclico con 8 colores)', () => {
    const { container, rerender } = render(<RoomCard sala={crearSala({ asignatura_id: 1 })} />);
    const cabecera = () => container.querySelector('div.bg-gradient-to-br') as HTMLElement;
    expect(cabecera().className).toContain('from-blue-600');
    rerender(<RoomCard sala={crearSala({ asignatura_id: 9 })} />);
    expect(cabecera().className).toContain('from-blue-600'); // 9 % 8 = 1
    rerender(<RoomCard sala={crearSala({ asignatura_id: 0 })} />);
    expect(cabecera().className).toContain('from-violet-600');
  });

  it('al hacer clic registra al participante con unirse_sala y navega a la página de la sala', async () => {
    const u = userEvent.setup();
    render(<RoomCard sala={crearSala({ id: 'abc' })} />);

    await u.click(screen.getByRole('heading', { name: 'Repaso de cálculo' }));

    expect(rpcMock).toHaveBeenCalledWith('unirse_sala', { p_sala_id: 'abc' });
    await waitFor(() => expect(push).toHaveBeenCalledWith('/sala/abc'));
  });

  it('si unirse_sala devuelve error, muestra el mensaje y no navega', async () => {
    const u = userEvent.setup();
    rpcMock.mockResolvedValueOnce({ error: { message: 'La sala está llena' } });

    render(<RoomCard sala={crearSala({ id: 'abc' })} />);
    await u.click(screen.getByRole('heading', { name: 'Repaso de cálculo' }));

    expect(await screen.findByText('La sala está llena')).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
  });

  it('en salas privadas pide contraseña antes de llamar a unirse_sala', async () => {
    const u = userEvent.setup();
    render(<RoomCard sala={crearSala({ id: 'priv-1', tipo: 'privada' })} />);

    await u.click(screen.getByRole('heading', { name: 'Repaso de cálculo' }));
    expect(rpcMock).not.toHaveBeenCalled();

    await u.type(screen.getByPlaceholderText('Contraseña de la sala'), 'secreto123');
    await u.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(rpcMock).toHaveBeenCalledWith('unirse_sala', {
      p_sala_id: 'priv-1',
      p_password: 'secreto123',
    });
    await waitFor(() => expect(push).toHaveBeenCalledWith('/sala/priv-1'));
  });

  it('no hace nada al pulsar sobre una sala llena', async () => {
    const u = userEvent.setup();
    render(
      <RoomCard
        sala={crearSala({
          id: 'llena-1',
          limite_usuarios: 5,
          participantes: [{ count: 5 }],
        })}
      />
    );

    await u.click(screen.getByRole('heading', { name: 'Repaso de cálculo' }));
    expect(rpcMock).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it('muestra el icono de verificada cuando la sala está verificada', () => {
    render(<RoomCard sala={crearSala({ verificada: true })} />);
    expect(screen.getByTitle('Sala verificada')).toBeInTheDocument();
  });

  it('no muestra el icono de verificada cuando la sala no lo está', () => {
    render(<RoomCard sala={crearSala({ verificada: false })} />);
    expect(screen.queryByTitle('Sala verificada')).toBeNull();
  });
});
