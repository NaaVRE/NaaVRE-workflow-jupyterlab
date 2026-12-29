import * as React from 'react';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {
  IConfig,
  IFlowChartCallbacks,
  ILink
} from '@mrblenny/react-flow-chart';

import { CellInfo } from '../common/CellInfo';
import { CellInfoHeader } from '../common/CellInfoHeader';
import { IChart, INode } from '../../utils/chart';
import { AddToNotebookDialog, INotebookSelection } from './AddToNotebookDialog';

function LinkEditor({ link, onClose }: { link: ILink; onClose: () => void }) {
  return <CellInfoHeader onClose={onClose}>Link</CellInfoHeader>;
}

function NodeEditor({
  node,
  onClose,
  onAddToNotebook
}: {
  node: INode;
  onClose: () => void;
  onAddToNotebook: () => void;
}) {
  return (
    <>
      <CellInfoHeader onClose={onClose}>
        {node.properties.cell.title}
      </CellInfoHeader>
      <CellInfo cell={node.properties.cell} />
      {node.properties.cell.is_draft && (
        <div style={{ margin: '15px' }}>
          <Button variant="contained" onClick={onAddToNotebook}>
            Add to notebook
          </Button>
        </div>
      )}
    </>
  );
}

export function ChartElementEditor({
  chart,
  setChart,
  callbacks,
  config
}: {
  chart: IChart;
  setChart: (chart: IChart) => void;
  callbacks: IFlowChartCallbacks;
  config: IConfig;
}) {
  const [addToNotebookDialogOpen, setAddToNotebookDialogOpen] =
    React.useState(false);
  const [selectedNotebook, setSelectedNotebook] = React.useState<{
    nodeId: string;
    selection: INotebookSelection;
  } | null>(null);

  // when no chart element is selected, chart.selected === {}
  if (!chart.selected.id) {
    return <></>;
  }

  function onClose() {
    setChart({
      ...chart,
      selected: {}
    });
  }

  function onSelectNotebook(selection: INotebookSelection) {
    setSelectedNotebook({ nodeId: chart.selected.id as string, selection });
    setAddToNotebookDialogOpen(false);
  }

  return (
    <>
      <Paper
        elevation={6}
        sx={{
          position: 'absolute',
          top: 20,
          right: 20,
          width: 380,
          maxHeight: 'calc(100% - 40px)',
          overflowX: 'clip',
          overflowY: 'scroll'
        }}
      >
        {chart.selected.type === 'link' && (
          <LinkEditor
            link={chart.links[chart.selected.id as string]}
            onClose={onClose}
          />
        )}
        {chart.selected.type === 'node' && (
          <NodeEditor
            node={chart.nodes[chart.selected.id as string]}
            onClose={onClose}
            onAddToNotebook={() => setAddToNotebookDialogOpen(true)}
          />
        )}
        {chart.selected.type === 'node' &&
          chart.nodes[chart.selected.id as string].properties.cell.is_draft &&
          selectedNotebook?.nodeId === chart.selected.id && (
            <Typography variant="body2" sx={{ mx: 2, mb: 2 }}>
              Selected notebook: {selectedNotebook.selection.path}
            </Typography>
          )}
        <div style={{ margin: '15px' }}>
          <Button
            variant="contained"
            onClick={() => {
              return callbacks.onDeleteKey({ config: config });
            }}
          >
            Delete
          </Button>
        </div>
      </Paper>
      <AddToNotebookDialog
        open={addToNotebookDialogOpen}
        onClose={() => setAddToNotebookDialogOpen(false)}
        onSelect={onSelectNotebook}
      />
    </>
  );
}
