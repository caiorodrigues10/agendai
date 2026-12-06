/// <reference types="vitest/globals" />
import { apiClient } from './apiClient';
import { schedulingApi } from './schedulingApi';

vi.mock('./apiClient', () => ({ apiClient: vi.fn() }));

const request = vi.mocked(apiClient);

describe('schedulingApi.cancelAppointment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    request.mockResolvedValue(undefined);
  });

  it('cancels through POST /appointments/:id/cancel with the optional reason', async () => {
    await schedulingApi.cancelAppointment('appointment-1', 'Profissional indisponível');

    expect(request).toHaveBeenCalledWith(
      '/api/appointments/appointment-1/cancel',
      'POST',
      { reason: 'Profissional indisponível' },
      ''
    );
  });

  it('sends an empty reason when the panel cancels without one', async () => {
    await schedulingApi.cancelAppointment('appointment-1');

    expect(request).toHaveBeenCalledWith(
      '/api/appointments/appointment-1/cancel',
      'POST',
      { reason: undefined },
      ''
    );
  });
});
