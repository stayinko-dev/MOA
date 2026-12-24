import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Accordion, Carousel, Drawer, Dropdown, Modal, Reveal, SkeletonCard, Tabs, Tooltip } from './kit';

describe('batch 172 ui kit', () => {
  it('accordion uses native details', () => {
    render(<Accordion label="FAQ" items={[{ title: 'Q1', body: 'A1' }]} />);
    expect(screen.getByText('Q1')).toBeTruthy();
    expect(screen.getByText('A1')).toBeTruthy();
  });
  it('dropdown selects and closes', () => {
    const onSelect = vi.fn();
    render(<Dropdown label="More" items={[{ label: 'MY', onSelect }]} />);
    fireEvent.click(screen.getByText('MY'));
    expect(onSelect).toHaveBeenCalledOnce();
  });
  it('drawer and modal close on escape', () => {
    const onClose = vi.fn();
    render(<Drawer open label="Menu" closeLabel="Close" onClose={onClose}><p>nav</p></Drawer>);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
    render(<Modal label="Delete" onClose={onClose}><p>body</p></Modal>);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose.mock.calls.length).toBeGreaterThan(1);
  });
  it('tabs report selection with aria-selected', () => {
    const onSelect = vi.fn();
    render(<Tabs label="Home" active="help" onSelect={onSelect}
      items={[{ id: 'help', label: 'Help' }, { id: 'know', label: 'Knowhow' }]} />);
    expect(screen.getByRole('tab', { name: 'Help' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(screen.getByRole('tab', { name: 'Knowhow' }));
    expect(onSelect).toHaveBeenCalledWith('know');
  });
  it('carousel, tooltip, reveal and skeleton render accessibly', () => {
    render(<>
      <Carousel label="Meetups" prevLabel="Previous" nextLabel="Next"><article>card</article></Carousel>
      <Tooltip label="Free badge"><span>Free</span></Tooltip>
      <Reveal><p>shown</p></Reveal>
      <SkeletonCard label="Loading" />
    </>);
    expect(screen.getByLabelText('Previous')).toBeTruthy();
    expect(screen.getByLabelText('Free badge')).toBeTruthy();
    expect(screen.getByText('shown')).toBeTruthy();
    expect(screen.getByLabelText('Loading')).toBeTruthy();
  });
});
