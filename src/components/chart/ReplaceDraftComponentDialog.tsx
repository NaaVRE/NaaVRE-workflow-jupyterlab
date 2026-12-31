import React, { useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { ICell } from '../../naavre-common/types/NaaVRECatalogue/WorkflowCells';
import { SettingsContext } from '../../settings';
import { fetchListFromCatalogue } from '../../utils/catalog';

function getMissingVariables(draft: ICell, implemented: ICell) {
  return {
    inputs: draft.inputs
      .filter(
        variable =>
          !implemented.inputs.some(
            candidate => candidate.name === variable.name
          )
      )
      .map(variable => variable.name),
    outputs: draft.outputs
      .filter(
        variable =>
          !implemented.outputs.some(
            candidate => candidate.name === variable.name
          )
      )
      .map(variable => variable.name)
  };
}

function formatCreatedDate(created: string | undefined) {
  if (!created) {
    return 'Unknown';
  }
  const date = new Date(created);
  return Number.isNaN(date.getTime()) ? created : date.toLocaleString();
}

export function ReplaceDraftComponentDialog({
  open,
  draftCell,
  onClose,
  onReplace
}: {
  open: boolean;
  draftCell: ICell;
  onClose: () => void;
  onReplace: (cell: ICell) => void;
}) {
  const settings = React.useContext(SettingsContext);
  const [candidates, setCandidates] = useState<ICell[]>([]);
  const [selectedUrl, setSelectedUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    let cancelled = false;
    const loadCandidates = async () => {
      setLoading(true);
      setError(null);
      setCandidates([]);
      setSelectedUrl('');
      setConfirming(false);
      try {
        if (!settings.catalogueServiceUrl) {
          throw new Error('The catalogue service URL is not configured.');
        }
        const searchParams = new URLSearchParams({
          title: draftCell.title,
          is_draft: 'false'
        });
        if (settings.virtualLab) {
          searchParams.set('virtual_lab', settings.virtualLab);
        }
        const response = await fetchListFromCatalogue<ICell>(
          `${settings.catalogueServiceUrl}/workflow-cells/?${searchParams}`,
          true
        );
        if (!cancelled) {
          const matches = response.results
            .filter(cell => !cell.is_draft && cell.title === draftCell.title)
            .sort((a, b) => (b.version ?? 0) - (a.version ?? 0));
          setCandidates(matches);
          setSelectedUrl(matches[0]?.url ?? '');
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error ? loadError.message : String(loadError)
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    void loadCandidates();
    return () => {
      cancelled = true;
    };
  }, [
    open,
    draftCell.title,
    settings.catalogueServiceUrl,
    settings.virtualLab
  ]);

  const selectedCell = candidates.find(cell => cell.url === selectedUrl);
  const missingVariables = useMemo(
    () =>
      selectedCell
        ? getMissingVariables(draftCell, selectedCell)
        : { inputs: [], outputs: [] },
    [draftCell, selectedCell]
  );
  const hasMissingVariables =
    missingVariables.inputs.length > 0 || missingVariables.outputs.length > 0;

  const handleReplace = () => {
    if (selectedCell === undefined) {
      return;
    }
    if (hasMissingVariables && !confirming) {
      setConfirming(true);
      return;
    }
    onReplace(selectedCell);
    onClose();
  };

  return (
    <Dialog
      aria-labelledby="replace-draft-component-dialog-title"
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle id="replace-draft-component-dialog-title">
        Replace draft component by implemented component
      </DialogTitle>
      <DialogContent>
        {loading && <Typography>Searching the catalogue…</Typography>}
        {error !== null && <Alert severity="error">{error}</Alert>}
        {!loading && error === null && candidates.length === 0 && (
          <Alert severity="info">
            No implemented component with the title &quot;{draftCell.title}
            &quot; has been found in your catalog.
          </Alert>
        )}
        {candidates.length > 0 && (
          <FormControl fullWidth>
            <RadioGroup
              aria-label="Implemented component version"
              value={selectedUrl}
              onChange={event => {
                setSelectedUrl(event.target.value);
                setConfirming(false);
              }}
            >
              {candidates.map(cell => (
                <FormControlLabel
                  key={cell.url}
                  value={cell.url}
                  control={<Radio />}
                  label={
                    <Stack>
                      <Typography variant="body2">
                        Version {cell.version ?? 'unknown'}
                      </Typography>
                      <Typography variant="caption">
                        Owner: {cell.owner ?? 'Unknown'} · Created:{' '}
                        {formatCreatedDate(cell.created)}
                      </Typography>
                    </Stack>
                  }
                />
              ))}
            </RadioGroup>
          </FormControl>
        )}
        {hasMissingVariables && selectedCell !== undefined && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            The selected component is missing draft
            {missingVariables.inputs.length > 0 && (
              <> inputs: {missingVariables.inputs.join(', ')}</>
            )}
            {missingVariables.outputs.length > 0 && (
              <> outputs: {missingVariables.outputs.join(', ')}</>
            )}
            . Links to these ports will be removed.
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        {candidates.length > 0 && (
          <Button
            variant="contained"
            disabled={loading || error !== null || selectedCell === undefined}
            onClick={handleReplace}
          >
            {hasMissingVariables && confirming ? 'Confirm' : 'Replace'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
