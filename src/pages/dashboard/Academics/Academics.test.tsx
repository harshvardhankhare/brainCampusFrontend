import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import Academics from './Academics';
import api from '../../../api/axios';
import { renderWithProviders } from '../../../test/renderWithProviders';

vi.mock('../../../api/axios', () => ({
  default: {
    get: vi.fn(),
  },
}));

const app = () => (
  <Routes>
    <Route path="/dashboard/academics" element={<Academics />} />
    <Route
      path="/dashboard/academics/setup"
      element={<h1>Manage Classes & Subjects</h1>}
    />
  </Routes>
);

const academicYears = [
  { id: 1, name: '2025-2026', active: false },
  { id: 2, name: '2026-2027', active: true },
];

const classes = [
  {
    id: 1,
    name: 'Class 10',
    section: 'A',
    academicYear: '2026-2027',
  },
  {
    id: 2,
    name: 'Class 10',
    section: 'B',
    academicYear: '2026-2027',
  },
  {
    id: 3,
    name: 'Class 9',
    section: 'A',
    academicYear: '2025-2026',
  },
];

const classSubjects = [
  {
    id: 1,
    classId: 1,
    className: 'Class 10',
    section: 'A',
    subjectId: 1,
    subjectName: 'Mathematics',
    subjectCode: 'MATH',
    academicYear: '2026-2027',
  },
  {
    id: 2,
    classId: 1,
    className: 'Class 10',
    section: 'A',
    subjectId: 2,
    subjectName: 'Science',
    subjectCode: 'SCI',
    academicYear: '2026-2027',
  },
];

const exams = [
  {
    id: 1,
    name: 'Mid Term Examination',
    academicYear: '2026-2027',
    className: 'Class 10',
    section: 'A',
    startDate: '2026-12-20',
  },
  {
    id: 2,
    name: 'Old Examination',
    academicYear: '2025-2026',
    className: 'Class 9',
    section: 'A',
    startDate: '2025-12-20',
  },
];

const dashboardCounts = {
  students: 500,
  teachers: 30,
  classes: 20,
  subjects: 15,
  exams: 8,
  classSubjectAssignments: 45,
};

const pageData = (items: unknown[], totalPages = 1, totalElements = items.length) => ({
  content: items,
  totalPages,
  totalElements,
});

const mockApi = () => {
  vi.mocked(api.get).mockImplementation((url) => {
    const responses: Record<string, unknown> = {
      '/academic-years': academicYears,
      '/classes': classes,
      '/class-subjects': classSubjects,
      '/exams': exams,
      '/management/dashboard/counts': dashboardCounts,
    };

    return Promise.resolve({
      data: { data: responses[url] },
    } as never);
  });
};

const mockPagedApi = () => {
  vi.mocked(api.get).mockImplementation((url) => {
    const responses: Record<string, unknown> = {
      '/academic-years': academicYears,
      '/classes': pageData(classes, 3, 25),
      '/class-subjects': classSubjects,
      '/exams': pageData(exams, 2, 15),
      '/management/dashboard/counts': dashboardCounts,
    };

    return Promise.resolve({
      data: { data: responses[url] },
    } as never);
  });
};

const getCallsFor = (url: string) =>
  vi.mocked(api.get).mock.calls.filter(([calledUrl]) => calledUrl === url).length;

describe('Academics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApi();
  });

  // Initial rendering

  it('renders the academics page heading', async () => {
    renderWithProviders(app(), { route: '/dashboard/academics' });

    expect(
      screen.getByRole('heading', { name: 'Academics' })
    ).toBeInTheDocument();

    expect(
      await screen.findByText('Classes & Subjects (2026-2027)')
    ).toBeInTheDocument();
  });

  it('fetches academic years and selects the active year by default', async () => {
    renderWithProviders(app(), { route: '/dashboard/academics' });

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/academic-years');
    });

    expect(await screen.findByLabelText('Academic Year')).toHaveValue(
      '2026-2027'
    );
  });

  it('selects the first academic year when no active year exists', async () => {
    vi.mocked(api.get).mockImplementation((url) => {
      const responses: Record<string, unknown> = {
        '/academic-years': [
          { id: 1, name: '2025-2026', active: false },
          { id: 2, name: '2026-2027', active: false },
        ],
        '/classes': [],
        '/class-subjects': [],
        '/exams': [],
        '/management/dashboard/counts': {},
      };

      return Promise.resolve({
        data: { data: responses[url] },
      } as never);
    });

    renderWithProviders(app(), { route: '/dashboard/academics' });

    expect(await screen.findByLabelText('Academic Year')).toHaveValue(
      '2025-2026'
    );
  });

  it('disables the year selector and shows empty states when no years exist', async () => {
    vi.mocked(api.get).mockImplementation((url) => {
      const responses: Record<string, unknown> = {
        '/academic-years': [],
        '/classes': [],
        '/class-subjects': [],
        '/exams': [],
        '/management/dashboard/counts': {},
      };

      return Promise.resolve({
        data: { data: responses[url] },
      } as never);
    });

    renderWithProviders(app(), { route: '/dashboard/academics' });

    expect(await screen.findByLabelText('Academic Year')).toBeDisabled();
    expect(await screen.findByText(/No classes found/)).toBeInTheDocument();
    expect(await screen.findByText(/No exams scheduled/)).toBeInTheDocument();
  });

  // Dashboard statistics

  it('displays dashboard statistics from the API', async () => {
    renderWithProviders(app(), { route: '/dashboard/academics' });

    expect(await screen.findByText('500')).toBeInTheDocument();
    expect(screen.getByText('30')).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
    expect(screen.getByText('15')).toBeInTheDocument();
    expect(screen.getByText('8')).toBeInTheDocument();
    expect(screen.getByText('45')).toBeInTheDocument();
  });

  it('displays zero when dashboard count fields are missing', async () => {
    vi.mocked(api.get).mockImplementation((url) => {
      const responses: Record<string, unknown> = {
        '/academic-years': academicYears,
        '/classes': [],
        '/class-subjects': [],
        '/exams': [],
        '/management/dashboard/counts': {},
      };

      return Promise.resolve({
        data: { data: responses[url] },
      } as never);
    });

    renderWithProviders(app(), { route: '/dashboard/academics' });

    const totalStudents = screen.getByText('Total Students');

    expect(
      await within(totalStudents.parentElement!).findByText('0')
    ).toBeInTheDocument();
  });

  // Classes and subjects

  it('displays only classes belonging to the selected academic year', async () => {
    renderWithProviders(app(), { route: '/dashboard/academics' });

    const sections = await screen.findAllByText('Section A');

    expect(sections).toHaveLength(1);
    expect(screen.getByText('Section B')).toBeInTheDocument();
    expect(screen.queryByText('Section 9')).not.toBeInTheDocument();

    expect(screen.getAllByText('Class 10')).toHaveLength(2);
    expect(screen.queryByText('Class 9')).not.toBeInTheDocument();
  });

  it('displays subjects assigned to a class', async () => {
    renderWithProviders(app(), { route: '/dashboard/academics' });

    expect(await screen.findByText('Mathematics')).toBeInTheDocument();
    expect(screen.getByText('Science')).toBeInTheDocument();
  });

  it('displays a message when a class has no assigned subjects', async () => {
    vi.mocked(api.get).mockImplementation((url) => {
      const responses: Record<string, unknown> = {
        '/academic-years': academicYears,
        '/classes': [classes[0]],
        '/class-subjects': [],
        '/exams': [],
        '/management/dashboard/counts': {},
      };

      return Promise.resolve({
        data: { data: responses[url] },
      } as never);
    });

    renderWithProviders(app(), { route: '/dashboard/academics' });

    expect(
      await screen.findByText('No subjects assigned yet')
    ).toBeInTheDocument();
  });

  it('displays an empty state when no classes exist', async () => {
    vi.mocked(api.get).mockImplementation((url) => {
      const responses: Record<string, unknown> = {
        '/academic-years': academicYears,
        '/classes': [],
        '/class-subjects': [],
        '/exams': [],
        '/management/dashboard/counts': {},
      };

      return Promise.resolve({
        data: { data: responses[url] },
      } as never);
    });

    renderWithProviders(app(), { route: '/dashboard/academics' });

    expect(await screen.findByText(/No classes found/)).toBeInTheDocument();
  });

  // Academic year filtering

  it('fetches classes and exams again when academic year changes', async () => {
    const user = userEvent.setup();

    renderWithProviders(app(), { route: '/dashboard/academics' });

    await screen.findByText('Classes & Subjects (2026-2027)');

    await user.selectOptions(
      screen.getByLabelText('Academic Year'),
      '2025-2026'
    );

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/classes', {
        params: {
          academicYear: '2025-2026',
          page: 0,
          size: 10,
        },
      });

      expect(api.get).toHaveBeenCalledWith('/exams', {
        params: {
          academicYear: '2025-2026',
          page: 0,
          size: 10,
        },
      });
    });

    expect(
      await screen.findByText('Classes & Subjects (2025-2026)')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Upcoming Exams (2025-2026)')
    ).toBeInTheDocument();
  });

  it('resets pagination when academic year changes', async () => {
    const user = userEvent.setup();
    mockPagedApi();

    renderWithProviders(app(), { route: '/dashboard/academics' });

    const nextButtons = await screen.findAllByRole('button', {
      name: 'Next page',
    });

    await user.click(nextButtons[0]);

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/classes', {
        params: {
          academicYear: '2026-2027',
          page: 1,
          size: 10,
        },
      });
    });

    await user.selectOptions(
      screen.getByLabelText('Academic Year'),
      '2025-2026'
    );

    await waitFor(() => {
      const classCalls = vi.mocked(api.get).mock.calls.filter(
        ([url]) => url === '/classes'
      );

      expect(classCalls.at(-1)?.[1]).toEqual({
        params: {
          academicYear: '2025-2026',
          page: 0,
          size: 10,
        },
      });
    });
  });

  // Exams

  it('displays upcoming exams in chronological order', async () => {
    vi.mocked(api.get).mockImplementation((url) => {
      const responses: Record<string, unknown> = {
        '/academic-years': academicYears,
        '/classes': [],
        '/class-subjects': [],
        '/exams': [
          {
            id: 1,
            name: 'Final Examination',
            academicYear: '2026-2027',
            className: 'Class 10',
            startDate: '2027-03-20',
          },
          {
            id: 2,
            name: 'Unit Test',
            academicYear: '2026-2027',
            className: 'Class 10',
            startDate: '2026-12-15',
          },
        ],
        '/management/dashboard/counts': {},
      };

      return Promise.resolve({
        data: { data: responses[url] },
      } as never);
    });

    renderWithProviders(app(), { route: '/dashboard/academics' });

    const unitTest = await screen.findByText('Unit Test');
    const finalExam = screen.getByText('Final Examination');

    expect(
      unitTest.compareDocumentPosition(finalExam) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('formats exam dates correctly', async () => {
    renderWithProviders(app(), { route: '/dashboard/academics' });

    expect(await screen.findByText('20 Dec 2026')).toBeInTheDocument();
  });

  it('displays an empty state when no exams exist', async () => {
    vi.mocked(api.get).mockImplementation((url) => {
      const responses: Record<string, unknown> = {
        '/academic-years': academicYears,
        '/classes': [],
        '/class-subjects': [],
        '/exams': [],
        '/management/dashboard/counts': {},
      };

      return Promise.resolve({
        data: { data: responses[url] },
      } as never);
    });

    renderWithProviders(app(), { route: '/dashboard/academics' });

    expect(await screen.findByText(/No exams scheduled/)).toBeInTheDocument();
  });

  // Navigation

  it('navigates to class and subject management', async () => {
    const user = userEvent.setup();

    renderWithProviders(app(), { route: '/dashboard/academics' });

    await user.click(
      screen.getByRole('button', {
        name: /manage classes & subjects/i,
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Manage Classes & Subjects',
      })
    ).toBeInTheDocument();
  });

  // Refresh

  it('refreshes classes, subjects, exams and dashboard counts', async () => {
    const user = userEvent.setup();

    renderWithProviders(app(), { route: '/dashboard/academics' });
    expect(await screen.findAllByText('Class 10')).toHaveLength(2);
    await screen.findByText('Mathematics');
    await screen.findByText('Mid Term Examination');
    await screen.findByText('500');

    const endpoints = [
      '/classes',
      '/class-subjects',
      '/exams',
      '/management/dashboard/counts',
    ];

    const initialCounts = Object.fromEntries(
      endpoints.map((endpoint) => [endpoint, getCallsFor(endpoint)])
    );

    await user.click(
      screen.getAllByRole('button', { name: /refresh/i })[0]
    );

    await waitFor(() => {
      endpoints.forEach((endpoint) => {
        expect(getCallsFor(endpoint)).toBe(initialCounts[endpoint] + 1);
      });
    });
  });

  // Pagination

  it('displays pagination when multiple pages exist', async () => {
    mockPagedApi();

    renderWithProviders(app(), { route: '/dashboard/academics' });

    expect(await screen.findByText('Showing 1–10 of 25')).toBeInTheDocument();

    expect(
      screen.getAllByRole('button', { name: 'Next page' })
    ).toHaveLength(2);
  });

  it('moves to the next page when pagination is used', async () => {
    const user = userEvent.setup();
    mockPagedApi();

    renderWithProviders(app(), { route: '/dashboard/academics' });

    const nextButtons = await screen.findAllByRole('button', {
      name: 'Next page',
    });

    await user.click(nextButtons[0]);

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/classes', {
        params: {
          academicYear: '2026-2027',
          page: 1,
          size: 10,
        },
      });
    });
  });

  it('changes the page size and resets pagination', async () => {
    const user = userEvent.setup();
    mockPagedApi();

    renderWithProviders(app(), { route: '/dashboard/academics' });

    const pageSizeSelectors = await screen.findAllByLabelText(
      'Rows per page'
    );

    await user.selectOptions(pageSizeSelectors[0], '25');

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/classes', {
        params: {
          academicYear: '2026-2027',
          page: 0,
          size: 25,
        },
      });
    });

    expect(api.get).toHaveBeenCalledWith('/exams', {
      params: {
        academicYear: '2026-2027',
        page: 0,
        size: 25,
      },
    });
  });

  // API errors

  it('handles academic year API failure', async () => {
    vi.mocked(api.get).mockRejectedValue(new Error('Network error'));

    renderWithProviders(app(), { route: '/dashboard/academics' });

    expect(await screen.findByLabelText('Academic Year')).toBeDisabled();
    expect(await screen.findByText(/No classes found/)).toBeInTheDocument();
    expect(await screen.findByText(/No exams scheduled/)).toBeInTheDocument();
  });

  it('handles class API failure', async () => {
    vi.mocked(api.get).mockImplementation((url) => {
      if (url === '/classes') {
        return Promise.reject(new Error('Failed to load classes'));
      }

      const responses: Record<string, unknown> = {
        '/academic-years': academicYears,
        '/class-subjects': classSubjects,
        '/exams': exams,
        '/management/dashboard/counts': dashboardCounts,
      };

      return Promise.resolve({
        data: { data: responses[url] },
      } as never);
    });

    renderWithProviders(app(), { route: '/dashboard/academics' });

    expect(await screen.findByText(/No classes found/)).toBeInTheDocument();
  });

  it('handles class-subject API failure', async () => {
    vi.mocked(api.get).mockImplementation((url) => {
      if (url === '/class-subjects') {
        return Promise.reject(new Error('Failed to load subjects'));
      }

      const responses: Record<string, unknown> = {
        '/academic-years': academicYears,
        '/classes': classes,
        '/exams': exams,
        '/management/dashboard/counts': dashboardCounts,
      };

      return Promise.resolve({
        data: { data: responses[url] },
      } as never);
    });

    renderWithProviders(app(), { route: '/dashboard/academics' });

    const emptyMessages = await screen.findAllByText(
      'No subjects assigned yet'
    );

    expect(emptyMessages.length).toBeGreaterThan(0);
  });

  it('handles exam API failure', async () => {
    vi.mocked(api.get).mockImplementation((url) => {
      if (url === '/exams') {
        return Promise.reject(new Error('Failed to load exams'));
      }

      const responses: Record<string, unknown> = {
        '/academic-years': academicYears,
        '/classes': classes,
        '/class-subjects': classSubjects,
        '/management/dashboard/counts': dashboardCounts,
      };

      return Promise.resolve({
        data: { data: responses[url] },
      } as never);
    });

    renderWithProviders(app(), { route: '/dashboard/academics' });

    expect(await screen.findByText(/No exams scheduled/)).toBeInTheDocument();
  });

  it('displays zero counts when dashboard counts API fails', async () => {
    vi.mocked(api.get).mockImplementation((url) => {
      if (url === '/management/dashboard/counts') {
        return Promise.reject(new Error('Failed to load counts'));
      }

      const responses: Record<string, unknown> = {
        '/academic-years': academicYears,
        '/classes': classes,
        '/class-subjects': classSubjects,
        '/exams': exams,
      };

      return Promise.resolve({
        data: { data: responses[url] },
      } as never);
    });

    renderWithProviders(app(), { route: '/dashboard/academics' });

    const totalStudents = screen.getByText('Total Students');

    expect(
      await within(totalStudents.parentElement!).findByText('0')
    ).toBeInTheDocument();
  });
});