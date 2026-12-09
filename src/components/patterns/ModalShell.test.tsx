import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ModalShell } from './ModalShell';

describe('ModalShell interaction', () => {
  it('does not dismiss a pending operation via Escape, backdrop or close button', () => {
    const close = vi.fn();
    render(<ModalShell open loading title="Salvar" titleId="save-title" onClose={close} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Fechar' }));
    fireEvent.click(document.querySelector('button[aria-hidden="true"]')!);
    expect(close).not.toHaveBeenCalled();
  });

  it('only closes the top dialog and retains scroll lock while its parent remains', () => {
    const parentClose = vi.fn();
    const childClose = vi.fn();
    const { rerender, unmount } = render(
      <>
        <ModalShell open title="Cliente" titleId="client-title" onClose={parentClose} />
        <ModalShell open title="Confirmar" titleId="confirm-title" onClose={childClose} />
      </>
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(childClose).toHaveBeenCalledOnce();
    expect(parentClose).not.toHaveBeenCalled();
    rerender(<ModalShell open title="Cliente" titleId="client-title" onClose={parentClose} />);
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.documentElement.style.overflow).toBe('hidden');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(parentClose).toHaveBeenCalledOnce();
    unmount();
    expect(document.body.style.overflow).toBe('');
    expect(document.documentElement.style.overflow).toBe('');
  });

  it('mantém o scroll bloqueado durante a saída e libera ao desmontar', () => {
    const { rerender, unmount } = render(
      <ModalShell
        open
        variant="fullscreen"
        title="Prévia da página"
        titleId="preview-fullscreen-title"
        onClose={() => undefined}
      />
    );
    expect(document.body.style.overflow).toBe('hidden');

    rerender(
      <ModalShell
        open={false}
        variant="fullscreen"
        title="Prévia da página"
        titleId="preview-fullscreen-title"
        onClose={() => undefined}
      />
    );
    expect(document.body.style.overflow).toBe('hidden');

    unmount();
    expect(document.body.style.overflow).toBe('');
  });

  it('supports a fullscreen variant and focuses the close button initially', async () => {
    const onClose = vi.fn();
    render(
      <ModalShell
        open
        variant="fullscreen"
        title="Prévia da página"
        titleId="preview-fullscreen-title"
        onClose={onClose}
      />
    );

    const dialog = screen.getByRole('dialog', { name: 'Prévia da página' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveClass('h-full', 'w-full');
    expect(dialog.parentElement).toHaveClass('h-[100dvh]', 'w-[100dvw]');

    const close = within(dialog).getByRole('button', { name: 'Fechar' });
    await waitFor(() => expect(close).toHaveFocus());

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe('ModalShell sheet', () => {
  it('renderiza o conteúdo no corpo rolável, com header e footer fixos', () => {
    render(
      <ModalShell
        open
        variant="sheet"
        title="Novo combo"
        titleId="combo-form-title"
        onClose={vi.fn()}
        footer={<button type="button">Salvar</button>}
      >
        <p>Conteúdo do combo</p>
      </ModalShell>,
    );

    const dialog = screen.getByRole('dialog');
    const body = dialog.querySelector('[data-modal-body="sheet"]') as HTMLElement;
    const footer = dialog.querySelector('[data-modal-footer="sheet"]') as HTMLElement;

    // O conteúdo vai para o scroller (não mais para dentro do header).
    expect(body).toContainElement(screen.getByText('Conteúdo do combo'));
    expect(body).toHaveClass('min-h-0', 'flex-1', 'overflow-y-auto');
    expect(dialog.querySelector('header')).not.toContainElement(screen.getByText('Conteúdo do combo'));

    // O footer é irmão do scroller — fica sempre visível.
    expect(footer).toContainElement(screen.getByRole('button', { name: 'Salvar' }));
    expect(footer.parentElement).toBe(dialog);
    expect(body.parentElement).toBe(dialog);
  });

  it('mantém os children no header quando existe body (retrocompatibilidade)', () => {
    render(
      <ModalShell
        open
        variant="sheet"
        title="Perfil do cliente"
        titleId="client-profile-title"
        onClose={vi.fn()}
        body={<p>Corpo rolável</p>}
      >
        <span>Abas do perfil</span>
      </ModalShell>,
    );

    const dialog = screen.getByRole('dialog');
    const body = dialog.querySelector('[data-modal-body="sheet"]') as HTMLElement;

    expect(dialog.querySelector('header')).toContainElement(screen.getByText('Abas do perfil'));
    expect(body).toContainElement(screen.getByText('Corpo rolável'));
    expect(body).not.toContainElement(screen.getByText('Abas do perfil'));
  });

  it('trava o scroll do body e do html enquanto está aberto', () => {
    const { unmount } = render(
      <ModalShell open title="Cliente" titleId="client-title" onClose={vi.fn()} />,
    );

    expect(document.body.style.overflow).toBe('hidden');
    expect(document.documentElement.style.overflow).toBe('hidden');

    unmount();

    expect(document.body.style.overflow).toBe('');
    expect(document.documentElement.style.overflow).toBe('');
  });
});
