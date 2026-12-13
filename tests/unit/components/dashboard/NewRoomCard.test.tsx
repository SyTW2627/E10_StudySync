// @vitest-environment jsdom
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import NewRoomCard from '@/components/dashboard/NewRoomCard';

vi.mock('@/components/rooms/CreateRoomForm', () => ({
  default: ({ onCreada }: { onCreada: () => void }) => (
    <button onClick={onCreada}>Mock Form</button>
  ),
}));

describe('NewRoomCard', () => {
  it('muestra el texto para crear una sala', () => {
    render(<NewRoomCard />);
    expect(screen.getByText('Crear una sala nueva')).toBeTruthy();
    expect(screen.getByText('Empieza una sesión de estudio')).toBeTruthy();
  });

  it('abre el diálogo al hacer clic en la tarjeta', () => {
    render(<NewRoomCard />);
    fireEvent.click(screen.getByText('Crear una sala nueva'));
    expect(screen.getByText('Crear sala')).toBeTruthy();
    expect(screen.getByText('Mock Form')).toBeTruthy();
  });

  it('cierra el diálogo cuando el formulario llama a onCreada', () => {
    render(<NewRoomCard />);
    fireEvent.click(screen.getByText('Crear una sala nueva'));
    fireEvent.click(screen.getByText('Mock Form')); // dispara onCreada
    expect(screen.queryByText('Crear sala')).toBeFalsy();
  });
});