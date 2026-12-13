import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import AcademicSetup from './AcademicSetup';
import api from '../../../api/axios';
import { renderWithProviders } from '../../../test/renderWithProviders';

vi.mock('../../../api/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const app = () => (
  <Routes>
    <Route path="/dashboard/academics/setup" element={<AcademicSetup />} />
    <Route
      path="/dashboard/academics"
      element={<h1>Academics Dashboard</h1>}
    />
  </Routes>
);

const academicYears = [
  {
    id: 1,
    name: '2025-2026',
    startDate: '2025-06-01',
    endDate: '2026-05-31',
    active: false,
  },
  {
    id: 2,
    name: '2026-2027',
    startDate: '2026-06-01',
    endDate: '2027-05-31',
    active: true,
  },
];

const classes = [
  { id: 1, name: 'Class 10', section: 'A', academicYear: '2026-2027' },
  { id: 2, name: 'Class 10', section: 'B', academicYear: '2026-2027' },
  { id: 3, name: 'Class 9', section: 'A', academicYear: '2025-2026' },
];

const subjects = [
  { id: 1, name: 'Mathematics', code: 'MATH' },
  { id: 2, name: 'Science', code: 'SCI' },
];

const pageData = (items: unknown[], totalPages = 1, totalElements = items.length) => ({
  content: items,
  totalPages,
  totalElements,
});

const mockApi = () => {
  vi.mocked(api.get).mockImplementation((url, config) => {
    const params = (config as any)?.params || {};
    const size = params.size;

    let response: unknown;

    if (url === '/academic-years') {
      response = academicYears;
    } else if (url === '/classes') {
      if (size === 100) {
        // Fetch-all call from fetchAllData
        response = pageData(classes);
      } else {
        // Paged call for the classes tab
        const year = params.academicYear;
        const filtered = year
          ? classes.filter((c) => c.academicYear === year)
          : classes;
        response = pageData(filtered);
      }
    } else if (url === '/subjects') {
      response = pageData(subjects);
    }

    return Promise.resolve({ data: { data: response } } as never);
  });
};

const mockPagedApi = () => {
  vi.mocked(api.get).mockImplementation((url, config) => {
    const params = (config as any)?.params || {};
    const size = params.size;

    let response: unknown;

    if (url === '/academic-years') {
      response = academicYears;
    } else if (url === '/classes') {
      if (size === 100) {
        response = pageData(classes);
      } else {
        const year = params.academicYear;
        const filtered = year
          ? classes.filter((c) => c.academicYear === year)
          : classes;
        response = pageData(filtered, 3, 25);
      }
    } else if (url === '/subjects') {
      response = pageData(subjects, 2, 15);
    }

    return Promise.resolve({ data: { data: response } } as never);
  });
};

const mockEmptyYears = () => {
  vi.mocked(api.get).mockImplementation((url) => {
    const responses: Record<string, unknown> = {
      '/academic-years': [],
      '/classes': pageData([]),
      '/subjects': pageData([]),
    };
    return Promise.resolve({ data: { data: responses[url as string] } } as never);
  });
};

describe('AcademicSetup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApi();
  });

  // =========================================================
  // Initial rendering
  // =========================================================

  it('renders the setup page heading and subtitle', async () => {
    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    expect(
      await screen.findByRole('heading', { name: 'Academic Setup' })
    ).toBeInTheDocument();

    expect(
      screen.getByText(/manage years, classes, subjects/i)
    ).toBeInTheDocument();
  });

  it('renders a back button to the academics dashboard', async () => {
    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    expect(
      await screen.findByRole('button', { name: /back to academics/i })
    ).toBeInTheDocument();
  });

  // =========================================================
  // Data loading
  // =========================================================

  it('fetches academic years on mount', async () => {
    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/academic-years');
    });
  });

  it('fetches classes with a large page size during initial load', async () => {
    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/classes', {
        params: { page: 0, size: 100 },
      });
    });
  });

  // =========================================================
  // Default tab selection
  // =========================================================

  it('auto-selects the active year and switches to the classes tab', async () => {
    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    // Classes tab content should be shown by default
    expect(await screen.findByText(/existing classes/i)).toBeInTheDocument();

    // The year filter should default to the active year
    expect(screen.getByRole('combobox')).toHaveValue('2026-2027');
  });

  it('selects the first year when no active year exists', async () => {
    vi.mocked(api.get).mockImplementation((url, config) => {
      const params = (config as any)?.params || {};
      if (url === '/academic-years') {
        return Promise.resolve({
          data: {
            data: [
              { id: 1, name: '2025-2026', startDate: '2025-06-01', endDate: '2026-05-31', active: false },
              { id: 2, name: '2026-2027', startDate: '2026-06-01', endDate: '2027-05-31', active: false },
            ],
          },
        } as never);
      }
      if (url === '/classes') {
        return Promise.resolve({
          data: { data: pageData(params.size === 100 ? classes : []) },
        } as never);
      }
      return Promise.resolve({ data: { data: pageData([]) } } as never);
    });

    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await waitFor(() => {
      expect(screen.getByRole('combobox')).toHaveValue('2025-2026');
    });
  });

  it('stays on the years tab when no academic years exist', async () => {
    mockEmptyYears();

    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    expect(
      await screen.findByText(/existing academic years \(0\)/i)
    ).toBeInTheDocument();
  });

  it('shows a warning banner when no academic years exist', async () => {
    mockEmptyYears();

    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    expect(
      await screen.findByText(/you must create an academic year/i)
    ).toBeInTheDocument();
  });

  // =========================================================
  // Tabs
  // =========================================================

  it('renders all four tab buttons', async () => {
    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await screen.findByText(/existing classes/i);

    expect(
      screen.getByRole('button', { name: /^academic years$/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^classes$/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^subjects$/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^promote students$/i })
    ).toBeInTheDocument();
  });

  it('disables classes and subjects tabs when no academic years exist', async () => {
    mockEmptyYears();

    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await screen.findByText(/existing academic years \(0\)/i);

    expect(
      screen.getByRole('button', { name: /^classes$/i })
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /^subjects$/i })
    ).toBeDisabled();
  });

  it('disables the promote tab when fewer than two years exist', async () => {
    vi.mocked(api.get).mockImplementation((url) => {
      const responses: Record<string, unknown> = {
        '/academic-years': [academicYears[0]],
        '/classes': pageData([]),
        '/subjects': pageData([]),
      };
      return Promise.resolve({ data: { data: responses[url as string] } } as never);
    });

    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await screen.findByText(/existing classes/i);

    expect(
      screen.getByRole('button', { name: /^promote students$/i })
    ).toBeDisabled();
  });

  it('switches between tabs when clicked', async () => {
    const user = userEvent.setup();
    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await screen.findByText(/existing classes/i);

    // Switch to Subjects
    await user.click(screen.getByRole('button', { name: /^subjects$/i }));
    expect(await screen.findByText(/existing subjects/i)).toBeInTheDocument();

    // Switch to Years
    await user.click(screen.getByRole('button', { name: /^academic years$/i }));
    expect(
      await screen.findByText(/existing academic years/i)
    ).toBeInTheDocument();
  });

  // =========================================================
  // Years tab
  // =========================================================

  it('displays existing academic years with their date ranges', async () => {
    const user = userEvent.setup();
    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await screen.findByText(/existing classes/i);
    await user.click(screen.getByRole('button', { name: /^academic years$/i }));

    expect(await screen.findByText('2025-2026')).toBeInTheDocument();
    expect(screen.getByText('2026-2027')).toBeInTheDocument();
    expect(screen.getByText(/2025-06-01 to 2026-05-31/)).toBeInTheDocument();
  });

  it('shows the Active badge on the active academic year', async () => {
    const user = userEvent.setup();
    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await screen.findByText(/existing classes/i);
    await user.click(screen.getByRole('button', { name: /^academic years$/i }));

    expect(await screen.findByText('Active')).toBeInTheDocument();
  });

  it('creates a new academic year via the form', async () => {
    const user = userEvent.setup();
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } } as never);

    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await screen.findByText(/existing classes/i);
    await user.click(screen.getByRole('button', { name: /^academic years$/i }));
    await screen.findByText(/add academic year/i);

    await user.type(
      screen.getByPlaceholderText(/e\.g\. 2026-2027/i),
      '2027-2028'
    );

    const dateInputs = document.querySelectorAll<HTMLInputElement>(
      'input[type="date"]'
    );
    fireEvent.change(dateInputs[0], { target: { value: '2027-06-01' } });
    fireEvent.change(dateInputs[1], { target: { value: '2028-05-31' } });

    await user.click(
      screen.getByRole('button', { name: /create academic year/i })
    );

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/academic-years', {
        name: '2027-2028',
        startDate: '2027-06-01',
        endDate: '2028-05-31',
      });
    });

    expect(
      await screen.findByText(/academic year 2027-2028 created/i)
    ).toBeInTheDocument();
  });

  // =========================================================
  // Classes tab
  // =========================================================

it('displays only classes belonging to the selected academic year', async () => {
  renderWithProviders(app(), { route: '/dashboard/academics/setup' });

  // Wait for the year-filtered state to settle ("Existing Classes (2)")
  const headingText = () =>
    screen.getByText(/existing classes/i).textContent?.replace(/\s+/g, '') ?? '';

  await waitFor(() => {
    expect(headingText()).toContain('(2)');
  });

  // Both Class 10 sections should be rendered as <strong> elements
  const classLabels = screen.getAllByText('Class 10');
  expect(classLabels).toHaveLength(2);

  // Verify the section letter via the wrapping <div>
  const normalized = (el: Element | null | undefined) =>
    (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

  expect(normalized(classLabels[0].parentElement)).toBe('Class 10 - Section A');
  expect(normalized(classLabels[1].parentElement)).toBe('Class 10 - Section B');

  // Class 9 belongs to a different academic year and must be filtered out
  expect(screen.queryByText('Class 9')).not.toBeInTheDocument();
});

  it('shows an empty state when no classes exist for the year', async () => {
    vi.mocked(api.get).mockImplementation((url, config) => {
      const params = (config as any)?.params || {};
      if (url === '/academic-years') {
        return Promise.resolve({ data: { data: academicYears } } as never);
      }
      if (url === '/classes') {
        return Promise.resolve({
          data: { data: pageData(params.size === 100 ? classes : []) },
        } as never);
      }
      return Promise.resolve({ data: { data: pageData([]) } } as never);
    });

    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    expect(
      await screen.findByText(/no classes found for 2026-2027/i)
    ).toBeInTheDocument();
  });

it('refetches classes when the year filter changes', async () => {
  const user = userEvent.setup();
  renderWithProviders(app(), { route: '/dashboard/academics/setup' });

  const headingText = () =>
    screen.getByText(/existing classes/i).textContent?.replace(/\s+/g, '') ?? '';

  // Wait for the initial 2026-2027 state
  await waitFor(() => {
    expect(headingText()).toContain('(2)');
  });

  await user.selectOptions(screen.getByRole('combobox'), '2025-2026');

  // Wait for the 2025-2026 state (only Class 9)
  await waitFor(() => {
    expect(headingText()).toContain('(1)');
  });

  expect(api.get).toHaveBeenCalledWith('/classes', {
    params: { academicYear: '2025-2026', page: 0, size: 10 },
  });

  // "Class 9" is a leaf <strong> so getByText matches it directly
  expect(screen.getByText('Class 9')).toBeInTheDocument();
  expect(screen.queryByText('Class 10')).not.toBeInTheDocument();
});

  it('creates a new class via the form', async () => {
    const user = userEvent.setup();
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } } as never);

    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await screen.findByText(/existing classes/i);

    await user.type(
      screen.getByPlaceholderText(/e\.g\. grade 5/i),
      'Grade 11'
    );
    await user.type(screen.getByPlaceholderText(/e\.g\. a$/i), 'C');

    await user.click(screen.getByRole('button', { name: /create class/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/classes', {
        name: 'Grade 11',
        section: 'C',
        academicYear: '2026-2027',
      });
    });

    expect(
      await screen.findByText(/class grade 11 \(c\) created/i)
    ).toBeInTheDocument();
  });

  // =========================================================
  // Subjects tab
  // =========================================================

  it('displays existing subjects with their codes', async () => {
    const user = userEvent.setup();
    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await screen.findByText(/existing classes/i);
    await user.click(screen.getByRole('button', { name: /^subjects$/i }));

    expect(await screen.findByText('Mathematics')).toBeInTheDocument();
    expect(screen.getByText('MATH')).toBeInTheDocument();
    expect(screen.getByText('Science')).toBeInTheDocument();
    expect(screen.getByText('SCI')).toBeInTheDocument();
  });

  it('creates a new subject and uppercases the code', async () => {
    const user = userEvent.setup();
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } } as never);

    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await screen.findByText(/existing classes/i);
    await user.click(screen.getByRole('button', { name: /^subjects$/i }));
    await screen.findByText(/add new subject/i);

    await user.type(
      screen.getByPlaceholderText(/e\.g\. mathematics/i),
      'History'
    );
    await user.type(
      screen.getByPlaceholderText(/e\.g\. math101/i),
      'hist'
    );

    await user.click(screen.getByRole('button', { name: /create subject/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/subjects', {
        name: 'History',
        code: 'HIST',
      });
    });
  });

  // =========================================================
  // Promote tab
  // =========================================================

  it('renders the promotion form', async () => {
    const user = userEvent.setup();
    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await screen.findByText(/existing classes/i);
    await user.click(
      screen.getByRole('button', { name: /^promote students$/i })
    );

    expect(
      await screen.findByText(/move an entire class/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /execute promotion/i })
    ).toBeInTheDocument();
  });

  it('submits the promotion form and displays the result', async () => {
    const user = userEvent.setup();
    vi.mocked(api.post).mockResolvedValue({
      data: {
        data: {
          totalStudents: 40,
          promotedStudents: 38,
          toClassName: 'Class 11',
          toAcademicYear: '2026-2027',
        },
      },
    } as never);

    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await screen.findByText(/existing classes/i);
    await user.click(
      screen.getByRole('button', { name: /^promote students$/i })
    );
    await screen.findByText(/move an entire class/i);

    // The promote tab renders four comboboxes: from year, from class, to year, to class
    const selects = screen.getAllByRole('combobox');

    await user.selectOptions(selects[0], '2025-2026'); // Source year
    await user.selectOptions(selects[1], '3'); // Class 9 (2025-2026)
    await user.selectOptions(selects[2], '2026-2027'); // Target year
    await user.selectOptions(selects[3], '1'); // Class 10 A (2026-2027)

    await user.click(
      screen.getByRole('button', { name: /execute promotion/i })
    );

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/promotions', {
        fromAcademicYearId: 1,
        fromClassId: 3,
        toAcademicYearId: 2,
        toClassId: 1,
      });
    });

    expect(
      await screen.findByText(/promotion successful/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/38/)).toBeInTheDocument();
    expect(screen.getByText(/40/)).toBeInTheDocument();
  });

  // =========================================================
  // Pagination
  // =========================================================

  it('displays pagination info and page controls when multiple pages exist', async () => {
    mockPagedApi();
    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    expect(
      await screen.findByText(/showing 1.10 of 25/i)
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Next page' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Last page' })
    ).toBeInTheDocument();
  });

  it('navigates to the next page when clicked', async () => {
    const user = userEvent.setup();
    mockPagedApi();

    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await screen.findByText(/showing 1.10 of 25/i);

    await user.click(screen.getByRole('button', { name: 'Next page' }));

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/classes', {
        params: { academicYear: '2026-2027', page: 1, size: 10 },
      });
    });

    expect(
      await screen.findByText(/showing 11.20 of 25/i)
    ).toBeInTheDocument();
  });

  it('resets pagination when the year filter changes', async () => {
    const user = userEvent.setup();
    mockPagedApi();

    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await screen.findByText(/showing 1.10 of 25/i);

    // Move to page 2
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/classes', {
        params: { academicYear: '2026-2027', page: 1, size: 10 },
      });
    });

    // Change year, should reset to page 0
    await user.selectOptions(screen.getByRole('combobox'), '2025-2026');

    await waitFor(() => {
      const classCalls = vi.mocked(api.get).mock.calls.filter(
        ([url]) => url === '/classes'
      );
      const lastCallParams = (classCalls.at(-1)?.[1] as any)?.params;
      expect(lastCallParams).toEqual({
        academicYear: '2025-2026',
        page: 0,
        size: 10,
      });
    });
  });

  // =========================================================
  // Navigation
  // =========================================================

  it('navigates back to the academics dashboard', async () => {
    const user = userEvent.setup();
    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    await user.click(
      await screen.findByRole('button', { name: /back to academics/i })
    );

    expect(
      await screen.findByRole('heading', { name: 'Academics Dashboard' })
    ).toBeInTheDocument();
  });

  // =========================================================
  // API errors
  // =========================================================

  it('shows an error banner when data loading fails', async () => {
    vi.mocked(api.get).mockRejectedValue(new Error('Network error'));

    renderWithProviders(app(), { route: '/dashboard/academics/setup' });

    expect(
      await screen.findByText(/failed to load academic data/i)
    ).toBeInTheDocument();
  });

  it('shows an error banner when creating a class fails', async () => {
    const user = userEvent.setup();
    vi.mocked(api.post).mockRejectedValue({
      response: { data: { message: 'Class already exists' } },
    });

    renderWithProviders(app(), { route: '/dashboard/academics/setup' });
    await screen.findByText(/existing classes/i);

    await user.type(screen.getByPlaceholderText(/e\.g\. grade 5/i), 'Class 10');
    await user.type(screen.getByPlaceholderText(/e\.g\. a$/i), 'A');
    await user.click(screen.getByRole('button', { name: /create class/i }));

    expect(await screen.findByText('Class already exists')).toBeInTheDocument();
  });

  it('shows an error banner when creating a subject fails', async () => {
    const user = userEvent.setup();
    vi.mocked(api.post).mockRejectedValue({
      response: { data: { message: 'Subject code must be unique' } },
    });

    renderWithProviders(app(), { route: '/dashboard/academics/setup' });
    await screen.findByText(/existing classes/i);

    await user.click(screen.getByRole('button', { name: /^subjects$/i }));
    await screen.findByText(/add new subject/i);

    await user.type(screen.getByPlaceholderText(/e\.g\. mathematics/i), 'Math');
    await user.type(screen.getByPlaceholderText(/e\.g\. math101/i), 'MATH');
    await user.click(screen.getByRole('button', { name: /create subject/i }));

    expect(
      await screen.findByText('Subject code must be unique')
    ).toBeInTheDocument();
  });

  it('shows a generic error when the API error has no message', async () => {
    const user = userEvent.setup();
    vi.mocked(api.post).mockRejectedValue(new Error('Network down'));

    renderWithProviders(app(), { route: '/dashboard/academics/setup' });
    await screen.findByText(/existing classes/i);

    await user.type(screen.getByPlaceholderText(/e\.g\. grade 5/i), 'Grade 11');
    await user.type(screen.getByPlaceholderText(/e\.g\. a$/i), 'A');
    await user.click(screen.getByRole('button', { name: /create class/i }));

    expect(
      await screen.findByText(/failed to create class/i)
    ).toBeInTheDocument();
  });
});