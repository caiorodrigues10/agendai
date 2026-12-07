import React from 'react';

/**
 * Atribuição do reCAPTCHA exigida pelos Termos do Google.
 *
 * O badge flutuante fica escondido em todas as telas
 * (`.grecaptcha-badge` em `styles/vendors.css`); em compensação, este texto
 * discreto aparece abaixo dos botões que chamam `getRecaptchaToken`
 * (entrar / criar conta / recuperar senha), com link para a Política de
 * Privacidade e os Termos de Serviço oficiais.
 */
export const RecaptchaNotice: React.FC<{ className?: string }> = ({ className = '' }) => (
  <p
    className={`text-2xs leading-relaxed text-text-muted text-center ${className}`.trim()}
  >
    Este site é protegido pelo reCAPTCHA e se aplicam a{' '}
    <a
      href="https://policies.google.com/privacy"
      target="_blank"
      rel="noopener"
      className="text-accent underline underline-offset-2 hover:text-accent-hover"
    >
      Política de Privacidade
    </a>{' '}
    e os{' '}
    <a
      href="https://policies.google.com/terms"
      target="_blank"
      rel="noopener"
      className="text-accent underline underline-offset-2 hover:text-accent-hover"
    >
      Termos de Serviço
    </a>{' '}
    do Google.
  </p>
);

export default RecaptchaNotice;
