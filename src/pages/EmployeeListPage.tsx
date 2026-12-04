import { useTransition } from 'react';
import { useTranslation } from 'react-i18next';
import { useEmployeeStore } from '@/store/useEmployeeStore';
import EmployeeHeader from '@/components/employees/EmployeeHeader';
import EmployeeCards from '@/components/employees/EmployeeCards';
import EmployeeFiltersBar from '@/components/employees/EmployeeFiltersBar';
import EmployeeTable from '@/components/employees/EmployeeTable';
import { Pagination } from '@/components/common/Pagination';
import EmployeeDetailsModal from '@/components/employees/EmployeeDetailsModal';
import DeleteEmployeeModal from '@/components/employees/DeleteEmployeeModal';
import ImportEmployeesModal from '@/components/employees/ImportEmployeesModal';

/**
 * @description: Directory page displaying employee lists, metrics, search/filtering, and pagination
 * @returns {JSX.Element} Employee list page component
 */
export function EmployeeListPage() {
  const { t: translateEmployees } = useTranslation('employee');
  const [isPending, startTransition] = useTransition();

  useEmployeeStore((state) => state.employees);
  const filters = useEmployeeStore((state) => state.filters);
  const getFilteredEmployees = useEmployeeStore((state) => state.getFilteredEmployees);
  const isLoading = useEmployeeStore((state) => state.isLoading);
  const error = useEmployeeStore((state) => state.error);
  const reloadEmployees = useEmployeeStore((state) => state.reloadEmployees);
  const resetFilters = useEmployeeStore((state) => state.resetFilters);
  const openAddModal = useEmployeeStore((state) => state.openAddModal);
  const setPage = useEmployeeStore((state) => state.setPage);

  const { paginatedEmployees, totalFiltered, totalPages, startIndex, endIndex } =
    getFilteredEmployees();

  /**
   * @description: Transition page selection to target page
   * @param {number} newPage - New page number
   * @returns {void}
   */
  const handlePageChange = (newPage: number) => {
    startTransition(() => {
      setPage(newPage);
    });
  };

  /**
   * @description: Reset employee filters and transition back to first page
   * @returns {void}
   */
  const handleClearFilters = () => {
    startTransition(() => {
      resetFilters();
    });
  };

  const showPagination = !isLoading && !error && totalFiltered > 0;

  return (
    <div className="flex-1 p-4 sm:p-6 lg:p-8 space-y-5 max-w-[1400px] mx-auto w-full">
      {/* 1. Header with title and action button */}
      <EmployeeHeader />

      {/* 2. Employee Summary Stats Cards */}
      <EmployeeCards />

      {/* 3. Filter Bar with Search input and dropdowns */}
      <EmployeeFiltersBar />

      {/* 3. Employee Data Table Card Container */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        {/* Table Content with Loading -> Error -> Empty -> Success States */}
        <EmployeeTable
          employees={paginatedEmployees}
          isLoading={isLoading}
          isPending={isPending}
          error={error}
          onRetry={() => void reloadEmployees()}
          onClearFilters={handleClearFilters}
          onAddEmployee={openAddModal}
        />

        {/* Pagination Footer */}
        {showPagination && (
          <Pagination
            totalFiltered={totalFiltered}
            startIndex={startIndex}
            endIndex={endIndex}
            totalPages={totalPages}
            currentPage={filters.page}
            onPageChange={handlePageChange}
            isPending={isPending}
            entityLabel={translateEmployees('pagination.employees', {
              defaultValue: 'employees',
            })}
          />
        )}
      </div>

      {/* Modals & Dialogs */}
      <EmployeeDetailsModal />
      <DeleteEmployeeModal />
      <ImportEmployeesModal />
    </div>
  );
}

export default EmployeeListPage;
