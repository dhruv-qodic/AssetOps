import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { GenerateReportModal } from '@/components/reports/GenerateReportModal';
import { useAssetStore } from '@/store/useAssetStore';
import { useEmployeeStore } from '@/store/useEmployeeStore';
import { toast } from 'sonner';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('GenerateReportModal Component', () => {
  const onCloseMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    useAssetStore.setState({ assets: [] });
    useEmployeeStore.setState({ employees: [] });
    window.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    window.URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should return null when isOpen is false', () => {
    const { container } = render(
      <GenerateReportModal
        isOpen={false}
        onClose={onCloseMock}
        reportType="Asset Overview"
        timeRange="Last 30 Days"
        department="All"
      />,
    );

    expect(container.firstChild).toBeNull();
  });

  it('should render modal title, report parameters, and export format options when open', () => {
    render(
      <GenerateReportModal
        isOpen={true}
        onClose={onCloseMock}
        reportType="Asset Overview"
        timeRange="Last 30 Days"
        department="All"
      />,
    );

    expect(screen.getByText('Export & Generate Report')).toBeInTheDocument();
    expect(screen.getByText('Asset Overview')).toBeInTheDocument();
    expect(screen.getByText('Last 30 Days')).toBeInTheDocument();
    expect(screen.getByText('PDF Document')).toBeInTheDocument();
    expect(screen.getByText('CSV Spreadsheet')).toBeInTheDocument();
  });

  it('should switch format when CSV format button is clicked', () => {
    render(
      <GenerateReportModal
        isOpen={true}
        onClose={onCloseMock}
        reportType="Asset Overview"
        timeRange="Last 30 Days"
        department="All"
      />,
    );

    const csvButton = screen.getByRole('button', { name: /csv spreadsheet/i });
    fireEvent.click(csvButton);
    expect(csvButton).toHaveClass('border-primary');
  });

  it('should compile report and show download ready state after clicking Compile & Download', () => {
    vi.useFakeTimers();

    render(
      <GenerateReportModal
        isOpen={true}
        onClose={onCloseMock}
        reportType="Asset Overview"
        timeRange="Last 30 Days"
        department="All"
      />,
    );

    const compileBtn = screen.getByRole('button', { name: /compile & download/i });
    fireEvent.click(compileBtn);

    act(() => {
      vi.advanceTimersByTime(1100);
    });

    expect(screen.getByText('Report Ready for Download')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /download file/i })).toBeInTheDocument();
  });

  it('should trigger file download and display toast on clicking download', () => {
    vi.useFakeTimers();

    render(
      <GenerateReportModal
        isOpen={true}
        onClose={onCloseMock}
        reportType="Asset Overview"
        timeRange="Last 30 Days"
        department="All"
      />,
    );

    const compileBtn = screen.getByRole('button', { name: /compile & download/i });
    fireEvent.click(compileBtn);

    act(() => {
      vi.advanceTimersByTime(1100);
    });

    const downloadBtn = screen.getByRole('button', { name: /download file/i });
    fireEvent.click(downloadBtn);

    expect(toast.success).toHaveBeenCalledWith('Report downloaded successfully');
    expect(onCloseMock).toHaveBeenCalledTimes(1);
  });

  it('should support viewing the report in a new tab', () => {
    vi.useFakeTimers();
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    render(
      <GenerateReportModal
        isOpen={true}
        onClose={onCloseMock}
        reportType="Asset Overview"
        timeRange="Last 30 Days"
        department="All"
      />,
    );

    const compileBtn = screen.getByRole('button', { name: /compile & download/i });
    fireEvent.click(compileBtn);

    act(() => {
      vi.advanceTimersByTime(1100);
    });

    const viewBtn = screen.getByRole('button', { name: /view report/i });
    expect(viewBtn).toBeInTheDocument();
    fireEvent.click(viewBtn);

    expect(openSpy).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith('Report preview opened in new tab');
    openSpy.mockRestore();
  });

  it('should notify parent onFilterChange callback when parameters are compiled', () => {
    vi.useFakeTimers();
    const onFilterChangeMock = vi.fn();

    render(
      <GenerateReportModal
        isOpen={true}
        onClose={onCloseMock}
        reportType="Asset Overview"
        timeRange="Last 30 Days"
        department="All"
        onFilterChange={onFilterChangeMock}
      />,
    );

    const compileBtn = screen.getByRole('button', { name: /compile & download/i });
    fireEvent.click(compileBtn);

    expect(onFilterChangeMock).toHaveBeenCalledWith({
      reportType: 'Asset Overview',
      timeRange: 'Last 30 Days',
      department: 'All',
    });
  });
});
