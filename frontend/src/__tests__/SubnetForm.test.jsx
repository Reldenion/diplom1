/**
 * Unit Tests for SubnetForm component.
 *
 * Coverage:
 *   Happy path:
 *     - Valid CIDR shows live preview with host count
 *     - Form submits successfully and calls mutate
 *
 *   Edge cases / error scenarios:
 *     - Invalid CIDR format shows validation error message
 *     - Missing required field blocks submission
 *     - Server 400 error maps field-level errors to form
 */
import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import SubnetForm from '../../features/ipam/SubnetForm';
import { theme } from '../../theme';

// ─── Mocks ────────────────────────────────────────────────────────────────────
const mockCreate = jest.fn();
const mockUpdate = jest.fn();

jest.mock('../../api/hooks/useIpam', () => ({
  useCreateSubnet: () => ({
    mutateAsync: mockCreate,
    isError: false,
  }),
  useUpdateSubnet: () => ({
    mutateAsync: mockUpdate,
    isError: false,
  }),
  useVRFs: () => ({
    data: [
      { id: 1, name: 'PROD' },
      { id: 2, name: 'DEV' },
    ],
  }),
  useVLANs: () => ({
    data: [
      { id: 1, vid: 100, name: 'Management' },
    ],
  }),
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

function renderForm(props = {}) {
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <SubnetForm open={true} onClose={jest.fn()} {...props} />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

// ─── Tests ────────────────────────────────────────────────────────────────────
describe('SubnetForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCreate.mockResolvedValue({ data: { id: 42, network: '10.0.0.0/24' } });
    mockUpdate.mockResolvedValue({ data: { id: 1, network: '10.0.0.0/24' } });
  });

  // ── Happy path: valid CIDR shows live preview ───────────────────────────────
  it('shows live CIDR preview with host count for a valid /24', async () => {
    renderForm();
    const networkInput = screen.getByLabelText(/подсеть \(cidr\)/i);

    await userEvent.type(networkInput, '192.168.1.0/24');

    await waitFor(() => {
      expect(screen.getByText('/24')).toBeInTheDocument();
      expect(screen.getByText(/254 хост/i)).toBeInTheDocument();
      expect(screen.getByText('IPv4')).toBeInTheDocument();
    });
  });

  // ── Happy path: form submits with valid data ────────────────────────────────
  it('calls createSubnet.mutateAsync with correct payload on submit', async () => {
    const onClose = jest.fn();
    renderForm({ onClose });

    await userEvent.type(
      screen.getByLabelText(/подсеть \(cidr\)/i),
      '10.100.0.0/16'
    );

    fireEvent.click(screen.getByRole('button', { name: /добавить/i }));

    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({ network: '10.100.0.0/16' })
      );
      expect(onClose).toHaveBeenCalled();
    });
  });

  // ── Edge case: invalid CIDR format shows error ──────────────────────────────
  it('shows validation error for invalid CIDR format', async () => {
    renderForm();
    const networkInput = screen.getByLabelText(/подсеть \(cidr\)/i);

    await userEvent.type(networkInput, 'not-a-cidr');
    fireEvent.click(screen.getByRole('button', { name: /добавить/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/некорректный формат/i)
      ).toBeInTheDocument();
    });

    // Should NOT call API
    expect(mockCreate).not.toHaveBeenCalled();
  });

  // ── Edge case: missing required CIDR field blocks submit ────────────────────
  it('shows required error when network field is empty', async () => {
    renderForm();

    // Do NOT fill the network field
    fireEvent.click(screen.getByRole('button', { name: /добавить/i }));

    await waitFor(() => {
      expect(screen.getByText(/обязательное поле/i)).toBeInTheDocument();
    });

    expect(mockCreate).not.toHaveBeenCalled();
  });

  // ── Edge case: server 400 maps field errors to form ────────────────────────
  it('displays server-side field errors returned from API', async () => {
    mockCreate.mockRejectedValue({
      response: {
        status: 400,
        data: {
          error: {
            code: 'validation_error',
            message: 'Подсеть пересекается',
            details: {
              network: ['Подсеть 10.0.0.0/16 пересекается с существующей 10.0.0.0/24.'],
            },
          },
        },
      },
    });

    renderForm();

    await userEvent.type(screen.getByLabelText(/подсеть \(cidr\)/i), '10.0.0.0/16');
    fireEvent.click(screen.getByRole('button', { name: /добавить/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/пересекается/i)
      ).toBeInTheDocument();
    });
  });

  // ── Edit mode: populates form with existing data ────────────────────────────
  it('pre-populates form fields when editing an existing subnet', async () => {
    const existingSubnet = {
      id: 5,
      network: '172.16.0.0/12',
      vrf: 1,
      vlan: 1,
      status: 'reserved',
      description: 'Тестовая подсеть',
      tags: ['core', 'production'],
    };

    renderForm({ subnet: existingSubnet });

    await waitFor(() => {
      const input = screen.getByLabelText(/подсеть \(cidr\)/i);
      expect(input.value).toBe('172.16.0.0/12');
    });

    expect(screen.getByRole('button', { name: /сохранить/i })).toBeInTheDocument();
  });
});
