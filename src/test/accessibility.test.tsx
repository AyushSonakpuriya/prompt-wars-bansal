import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { Tabs } from '@/components/ui/Tabs';

interface SampleRow {
  id: string;
  name: string;
}

describe('UI Accessibility & Keyboard Navigation', () => {
  it('supports keyboard Enter and Space activation on clickable DataTable rows', async () => {
    const user = userEvent.setup();
    const onRowClick = vi.fn();
    const columns: TableColumn<SampleRow>[] = [
      { key: 'id', header: 'ID', render: (r) => r.id },
      { key: 'name', header: 'Name', render: (r) => r.name },
    ];
    const rows: SampleRow[] = [{ id: 'R-1', name: 'Vijay Nagar Supply' }];

    render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} onRowClick={onRowClick} />);

    const rowEl = screen.getByText('Vijay Nagar Supply').closest('tr')!;
    expect(rowEl).toHaveAttribute('tabindex', '0');

    rowEl.focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onRowClick).toHaveBeenCalledTimes(2);
    expect(onRowClick).toHaveBeenCalledWith(rows[0]);
  });

  it('moves focus into Modal, closes on Escape, and restores focus to trigger', async () => {
    const user = userEvent.setup();

    function ModalHarness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open Dialog
          </button>
          <Modal open={open} onClose={() => setOpen(false)} title="Confirm Review">
            <button type="button">Inner Action</button>
          </Modal>
        </div>
      );
    }

    render(<ModalHarness />);
    const trigger = screen.getByRole('button', { name: 'Open Dialog' });
    await user.click(trigger);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close dialog' })).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('supports WAI-ARIA arrow-key navigation across Tabs', async () => {
    const user = userEvent.setup();

    function TabsHarness() {
      const [active, setActive] = useState('one');
      return (
        <Tabs
          activeTab={active}
          onChange={setActive}
          tabs={[
            { id: 'one', label: 'Overview' },
            { id: 'two', label: 'Similarity' },
            { id: 'three', label: 'Timeline' },
          ]}
        />
      );
    }

    render(<TabsHarness />);
    const overviewTab = screen.getByRole('tab', { name: 'Overview' });
    const similarityTab = screen.getByRole('tab', { name: 'Similarity' });
    const timelineTab = screen.getByRole('tab', { name: 'Timeline' });

    expect(overviewTab).toHaveAttribute('tabindex', '0');
    expect(similarityTab).toHaveAttribute('tabindex', '-1');

    overviewTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(similarityTab).toHaveAttribute('aria-selected', 'true');
    expect(similarityTab).toHaveFocus();

    await user.keyboard('{End}');
    expect(timelineTab).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{Home}');
    expect(overviewTab).toHaveAttribute('aria-selected', 'true');
  });
});

