import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { serviceAreasApi } from '../../infra/serviceAreasApi';
import { ServiceAreas } from './ServiceAreas';

const title = 'Seu salão também oferece outros serviços?';
const open = () => render(<ServiceAreas prompt barbershopId="loja" segment="NAIL_STUDIO" />);

describe('convite de modalidades', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(serviceAreasApi, 'get').mockResolvedValue({ success: true, data: { areas: [], staff: [] } });
  });

  it('não volta depois de fechado', async () => {
    const first = open();
    await screen.findByText(title);
    fireEvent.click(screen.getByRole('button', { name: /fechar/i }));
    first.unmount();

    open();
    await waitFor(() => expect(serviceAreasApi.get).toHaveBeenCalledTimes(2));
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(screen.queryByText(title)).toBeNull();
  });
});
