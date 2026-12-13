// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import LeftPanel from '@/app/_components/LeftPanel';

afterEach(cleanup);

describe('LeftPanel', () => {
  it('muestra el logo, el nombre de la marca y la ilustración con su texto alternativo', () => {
    render(<LeftPanel />);
    const logos = screen.getAllByAltText('Logo StudySync');
    expect(logos).toHaveLength(2);
    expect(logos[0].getAttribute('src')).toBe('/brand/logo.svg');
    expect(logos[1].getAttribute('src')).toBe('/brand/logo_oscuro.svg');
    expect(screen.getByText('StudySync')).toBeTruthy();
    expect(screen.getByAltText('Estudiantes estudiando juntos').getAttribute('src')).toBe('/illustrations/hero-students.svg');
  });

  it('muestra el lema y las tres insignias de funcionalidades', () => {
    render(<LeftPanel />);
    expect(screen.getByText('en compañía').tagName).toBe('STRONG');
    expect(screen.getByText('⏱ Pomodoro sincronizado')).toBeTruthy();
    expect(screen.getByText('💬 Chat, archivos y pizarra')).toBeTruthy();
    expect(screen.getByText('🏆 Horas y logros')).toBeTruthy();
  });

  it('indica que es exclusivo para la Universidad de La Laguna', () => {
    render(<LeftPanel />);
    expect(screen.getByText(/Exclusivo para la comunidad de la Universidad de La Laguna/)).toBeTruthy();
  });
});
