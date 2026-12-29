import React, { useContext, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Select from '@mui/material/Select';
import TextField from '@mui/material/TextField';

import { JupyterContext } from '../../jupyter-context';

type NotebookChoice = 'existing' | 'new';

export interface INotebookSelection {
  type: NotebookChoice;
  path: string;
}

async function getNotebookPaths(
  contents: NonNullable<
    NonNullable<
      React.ContextType<typeof JupyterContext>['app']
    >['serviceManager']
  >['contents'],
  directoryPath: string
): Promise<string[]> {
  const directory = await contents.get(directoryPath);
  const entries = directory.content;

  if (!Array.isArray(entries)) {
    return [];
  }

  const nestedPaths = await Promise.all(
    entries.map(async entry => {
      if (entry.type === 'directory') {
        return getNotebookPaths(contents, entry.path);
      }
      return entry.path.toLowerCase().endsWith('.ipynb') ? [entry.path] : [];
    })
  );

  return nestedPaths.flat().sort((a, b) => a.localeCompare(b));
}

export function AddToNotebookDialog({
  open,
  onClose,
  onSelect
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (selection: INotebookSelection) => void;
}) {
  const { app } = useContext(JupyterContext);
  const [choice, setChoice] = useState<NotebookChoice>('existing');
  const [notebookPaths, setNotebookPaths] = useState<string[]>([]);
  const [selectedPath, setSelectedPath] = useState('');
  const [newNotebookName, setNewNotebookName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    let cancelled = false;
    if (!app) {
      setLoading(false);
      setError('JupyterLab is not available.');
      return;
    }

    setLoading(true);
    setError(null);
    getNotebookPaths(app.serviceManager.contents, '/')
      .then(paths => {
        if (!cancelled) {
          setNotebookPaths(paths);
          setSelectedPath(currentPath =>
            paths.includes(currentPath) ? currentPath : (paths[0] ?? '')
          );
        }
      })
      .catch(loadError => {
        console.error('Failed to load notebooks', loadError);
        if (!cancelled) {
          setError(
            loadError instanceof Error ? loadError.message : String(loadError)
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [app, open]);

  const trimmedNewNotebookName = newNotebookName.trim();
  const canSelect =
    choice === 'existing'
      ? !loading && selectedPath !== ''
      : trimmedNewNotebookName !== '';

  const handleSelect = () => {
    if (!canSelect) {
      return;
    }

    const path =
      choice === 'existing'
        ? selectedPath
        : trimmedNewNotebookName.toLowerCase().endsWith('.ipynb')
          ? trimmedNewNotebookName
          : `${trimmedNewNotebookName}.ipynb`;
    onSelect({ type: choice, path });
    onClose();
  };

  return (
    <Dialog
      aria-labelledby="add-to-notebook-dialog-title"
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle id="add-to-notebook-dialog-title">
        Add to notebook
      </DialogTitle>
      <DialogContent>
        <RadioGroup
          value={choice}
          onChange={event => setChoice(event.target.value as NotebookChoice)}
        >
          <FormControlLabel
            value="existing"
            control={<Radio />}
            label="Existing notebook"
          />
          <FormControl
            fullWidth
            disabled={
              choice !== 'existing' || loading || notebookPaths.length === 0
            }
          >
            <InputLabel id="existing-notebook-label">Notebook</InputLabel>
            <Select
              labelId="existing-notebook-label"
              label="Notebook"
              value={selectedPath}
              onChange={event => setSelectedPath(event.target.value)}
            >
              {notebookPaths.map(path => (
                <MenuItem key={path} value={path}>
                  {path}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          {loading && (
            <CircularProgress
              size={24}
              aria-label="Loading notebooks"
              sx={{ mt: 1 }}
            />
          )}
          {!loading && notebookPaths.length === 0 && error === null && (
            <Alert severity="info" sx={{ mt: 1 }}>
              No existing notebooks were found.
            </Alert>
          )}
          <FormControlLabel
            value="new"
            control={<Radio />}
            label="New notebook"
          />
        </RadioGroup>
        <TextField
          fullWidth
          label="New notebook name"
          value={newNotebookName}
          onChange={event => setNewNotebookName(event.target.value)}
          disabled={choice !== 'new'}
          helperText="The .ipynb extension is added if omitted."
          sx={{ mt: 1 }}
        />
        {error !== null && (
          <Alert severity="error" sx={{ mt: 2 }}>
            Failed to load notebooks: {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={handleSelect}
          disabled={!canSelect}
        >
          Select notebook
        </Button>
      </DialogActions>
    </Dialog>
  );
}
