import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../infra/apiClient';
import {
  PREVIEW_FALLBACK_ERROR,
  previewErrorMessage,
  previewValidationMessage,
  translateIssueMessage,
  userFieldLabel,
} from './previewErrors';

function apiErrorWithIssues(status: number, issues: unknown[], message = 'Dados inválidos') {
  return new ApiError(message, status, undefined, {
    success: false,
    message,
    errors: issues,
    correlationId: 'corr-123',
  });
}

describe('previewErrors', () => {
  it('erro de validação do usuário mostra o campo e o motivo em pt-BR', () => {
    const error = apiErrorWithIssues(400, [
      { field: 'data.headline', message: 'String must contain at most 200 character(s)' },
    ]);

    expect(previewErrorMessage(error)).toBe('Título principal: no máximo 200 caracteres');
  });

  it('erro em serviço do usuário também é lido pelo dono', () => {
    const error = apiErrorWithIssues(400, [
      { field: 'data.services.0.name', message: 'Required' },
    ]);

    expect(previewErrorMessage(error)).toBe('Serviços: obrigatório');
  });

  it('erro de contrato interno vai para o console e mostra mensagem genérica', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const error = apiErrorWithIssues(400, [
      { field: 'logoUrl', message: 'String must contain at most 10000 character(s)' },
    ]);

    expect(previewErrorMessage(error)).toBe(PREVIEW_FALLBACK_ERROR);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[0]).toContain('contrato interno');
    spy.mockRestore();
  });

  it('400 sem issues mantém a mensagem do backend (ex.: campo legado)', () => {
    const error = new ApiError(
      'O campo legado "templateKey" foi removido; use o editor de Design v3.',
      400,
    );

    expect(previewErrorMessage(error)).toContain('campo legado "templateKey"');
  });

  it('404 e 5xx continuam com a mensagem amigável do apiClient', () => {
    // 404: a mensagem do backend é útil ("Rota não encontrada") e o retry
    // continua disponível; 5xx: mensagem genérica de indisponibilidade.
    expect(previewErrorMessage(new ApiError('Rota não encontrada', 404))).toBe(
      'Rota não encontrada',
    );
    expect(previewErrorMessage(new ApiError('Servidor indisponível', 503))).toBe(
      'Servidor indisponível',
    );
  });

  it('erro de rede usa a mensagem de conexão', () => {
    expect(previewErrorMessage(new TypeError('Failed to fetch'))).toContain(
      'Não foi possível conectar ao servidor',
    );
  });

  it('rótulos: só campo editável pelo dono tem rótulo', () => {
    expect(userFieldLabel('data.headline')).toBe('Título principal');
    expect(userFieldLabel('data.promo.percent')).toBe('Promoção');
    expect(userFieldLabel('overrides.colors.bg')).toBe('Cores');
    expect(userFieldLabel('designKey')).toBe('Estilo');
    expect(userFieldLabel('barbershopId')).toBeNull();
    expect(userFieldLabel('logoUrl')).toBeNull();
  });

  it('tradução das mensagens do Zod/AJV', () => {
    expect(translateIssueMessage('String must contain at most 200 character(s)')).toBe(
      'no máximo 200 caracteres',
    );
    expect(translateIssueMessage('Required')).toBe('obrigatório');
    expect(translateIssueMessage('must be string')).toBe('texto esperado');
    expect(translateIssueMessage('Invalid enum value. Expected \'a\' | \'b\'')).toBe('valor inválido');
  });

  it('sem erro de validação não há mensagem de issue', () => {
    expect(previewValidationMessage(new ApiError('Servidor indisponível', 503))).toBeNull();
  });
});
