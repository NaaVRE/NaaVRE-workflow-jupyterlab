import React, { useContext, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Select from '@mui/material/Select';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';

import { ICell } from '../../naavre-common/types/NaaVRECatalogue/WorkflowCells';
import {
  appendDraftCellToNotebook,
  createNotebookWithDraftCell,
  getNotebookKernelLanguage,
  generateDraftCellSource,
  listNotebookPaths,
  CellLanguage
} from '../../naavre-common/notebook';
import { JupyterContext } from '../../jupyter-context';

type NotebookChoice = 'existing' | 'new';

export function AddToNotebookDialog({
  open,
  onClose,
  cell
}: {
  open: boolean;
  onClose: () => void;
  cell: ICell;
}) {
  const { app, docManager } = useContext(JupyterContext);
  const [choice, setChoice] = useState<NotebookChoice>('existing');
  const [notebookPaths, setNotebookPaths] = useState<string[]>([]);
  const [selectedPath, setSelectedPath] = useState('');
  const [newNotebookName, setNewNotebookName] = useState('');
  const [newNotebookLanguage, setNewNotebookLanguage] =
    useState<CellLanguage>('python');
  const [notebookKernel, setNotebookKernel] = useState<{
    path: string;
    language: CellLanguage;
  } | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingKernel, setLoadingKernel] = useState(false);
  const [kernelError, setKernelError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    severity: 'success' | 'error';
    message: string;
  }>({ open: false, severity: 'success', message: '' });

  const existingNotebookLanguage =
    notebookKernel?.path === selectedPath ? notebookKernel.language : null;
  const language =
    choice === 'existing' ? existingNotebookLanguage : newNotebookLanguage;
  const cellSource = language ? generateDraftCellSource(cell, language) : '';
  const trimmedName = newNotebookName.trim();
  const canCreate =
    trimmedName !== '' &&
    !trimmedName.includes('/') &&
    !trimmedName.includes('\\');

  useEffect(() => {
    if (!open) {
      return;
    }

    setChoice('existing');
    setSelectedPath('');
    setNewNotebookName('');
    setNewNotebookLanguage('python');
    setNotebookKernel(null);
    setKernelError(null);
    setError(null);

    if (!app) {
      setError('JupyterLab is not available.');
      return;
    }

    let cancelled = false;
    setLoadingList(true);
    listNotebookPaths(app.serviceManager.contents)
      .then(paths => {
        if (!cancelled) {
          setNotebookPaths(paths);
          setSelectedPath(paths[0] ?? '');
        }
      })
      .catch(loadError => {
        console.error('Failed to load notebooks', loadError);
        if (!cancelled) {
          setError(
            `Could not list notebooks: ${
              loadError instanceof Error ? loadError.message : String(loadError)
            }`
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingList(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [app, open]);

  useEffect(() => {
    if (!open || choice !== 'existing' || !selectedPath || !app) {
      setLoadingKernel(false);
      return;
    }

    let cancelled = false;
    setLoadingKernel(true);
    setNotebookKernel(null);
    setKernelError(null);
    getNotebookKernelLanguage(app.serviceManager.contents, selectedPath)
      .then(language => {
        if (cancelled) {
          return;
        }
        if (language === null) {
          setKernelError(
            'Could not identify a Python or R kernel for this notebook.'
          );
          return;
        }
        setNotebookKernel({ path: selectedPath, language });
      })
      .catch(loadError => {
        console.error('Failed to read notebook kernel metadata', loadError);
        if (!cancelled) {
          setKernelError(
            `Could not read the notebook kernel: ${
              loadError instanceof Error ? loadError.message : String(loadError)
            }`
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingKernel(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [app, choice, open, selectedPath]);

  const handleAddToExisting = async () => {
    if (!app || !docManager) {
      setError('JupyterLab notebook services are not available.');
      return;
    }
    if (!selectedPath || !existingNotebookLanguage) {
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await appendDraftCellToNotebook(docManager, selectedPath, cellSource);
      onClose();
      setSnackbar({
        open: true,
        severity: 'success',
        message: `Cell added to ${selectedPath}.`
      });
    } catch (addError) {
      console.error('Failed to add draft cell to notebook', addError);
      setError(
        `Failed to add cell: ${
          addError instanceof Error ? addError.message : String(addError)
        }`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCreateNotebook = async () => {
    if (!app || !docManager) {
      setError('JupyterLab notebook services are not available.');
      return;
    }
    if (!canCreate) {
      return;
    }

    const name = trimmedName.toLowerCase().endsWith('.ipynb')
      ? trimmedName
      : `${trimmedName}.ipynb`;
    setBusy(true);
    setError(null);
    try {
      await createNotebookWithDraftCell(
        app.serviceManager.contents,
        docManager,
        name,
        cellSource,
        newNotebookLanguage
      );
      onClose();
      setSnackbar({
        open: true,
        severity: 'success',
        message: `Created ${name} with the draft cell.`
      });
    } catch (createError) {
      console.error('Failed to create notebook with draft cell', createError);
      setError(
        `Failed to create notebook: ${
          createError instanceof Error
            ? createError.message
            : String(createError)
        }`
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog
        aria-labelledby="add-to-notebook-dialog-title"
        open={open}
        onClose={busy ? undefined : onClose}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle id="add-to-notebook-dialog-title">
          Add to notebook
        </DialogTitle>
        <DialogContent>
          <RadioGroup
            row
            value={choice}
            onChange={event => setChoice(event.target.value as NotebookChoice)}
          >
            <FormControlLabel
              value="existing"
              control={<Radio disabled={busy} />}
              label="Existing notebook"
            />
            <FormControlLabel
              value="new"
              control={<Radio disabled={busy} />}
              label="New notebook"
            />
          </RadioGroup>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            Add to existing notebook
          </Typography>
          <Stack direction="row" spacing={1} alignItems="center">
            <FormControl fullWidth size="small">
              <InputLabel id="existing-notebook-label">Notebook</InputLabel>
              <Select
                labelId="existing-notebook-label"
                label="Notebook"
                value={selectedPath}
                onChange={event => {
                  setSelectedPath(event.target.value);
                  setChoice('existing');
                }}
                onFocus={() => setChoice('existing')}
                disabled={loadingList || busy}
              >
                {notebookPaths.length === 0 && (
                  <MenuItem disabled value="">
                    {loadingList ? 'Loading notebooks…' : 'No notebooks found'}
                  </MenuItem>
                )}
                {notebookPaths.map(path => (
                  <MenuItem key={path} value={path}>
                    {path}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {loadingList && <CircularProgress size={20} />}
          </Stack>
          {choice === 'existing' && selectedPath !== '' && (
            <Typography variant="body2" sx={{ mt: 1 }}>
              {loadingKernel
                ? 'Reading notebook kernel…'
                : existingNotebookLanguage
                  ? `Using ${existingNotebookLanguage === 'r' ? 'R' : 'Python'} kernel`
                  : kernelError}
            </Typography>
          )}
          <Button
            variant="contained"
            onClick={() => void handleAddToExisting()}
            disabled={
              choice !== 'existing' ||
              !selectedPath ||
              !existingNotebookLanguage ||
              loadingKernel ||
              loadingList ||
              busy
            }
            sx={{ mt: 1 }}
            fullWidth
          >
            {busy && choice === 'existing' ? 'Adding…' : 'Add to notebook'}
          </Button>

          <Divider sx={{ my: 2 }}>or create new</Divider>
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ mb: 1 }}
          >
            <Typography variant="subtitle2">New notebook</Typography>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={newNotebookLanguage}
              onChange={(_, value: CellLanguage | null) =>
                value && setNewNotebookLanguage(value)
              }
              aria-label="New notebook cell language"
              disabled={busy}
            >
              <ToggleButton value="python">Python</ToggleButton>
              <ToggleButton value="r">R</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="flex-start">
            <TextField
              size="small"
              fullWidth
              label="Notebook name"
              placeholder="e.g. my-analysis"
              helperText="A .ipynb extension is added automatically."
              value={newNotebookName}
              onChange={event => setNewNotebookName(event.target.value)}
              onFocus={() => setChoice('new')}
              onKeyDown={event => {
                setChoice('new');
                if (event.key === 'Enter') {
                  void handleCreateNotebook();
                }
              }}
              disabled={busy}
            />
            <Button
              variant="outlined"
              onClick={() => void handleCreateNotebook()}
              disabled={choice !== 'new' || !canCreate || busy}
              sx={{ mt: '2px', whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              {busy && choice === 'new' ? 'Creating…' : 'Create & add'}
            </Button>
          </Stack>

          <Typography
            variant="subtitle2"
            sx={{ mt: 2, mb: 0.5, color: 'text.secondary' }}
          >
            Cell that will be added:
          </Typography>
          <pre
            style={{
              margin: 0,
              padding: '10px 12px',
              background: '#f5f5f5',
              borderRadius: 4,
              fontSize: 12,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              fontFamily: 'monospace'
            }}
          >
            {choice === 'existing' && !existingNotebookLanguage
              ? 'Cell preview is available after the notebook kernel is identified.'
              : cellSource}
          </pre>
          {error !== null && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
          {kernelError !== null && choice === 'existing' && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {kernelError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar(state => ({ ...state, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity={snackbar.severity}
          onClose={() => setSnackbar(state => ({ ...state, open: false }))}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  );
}
