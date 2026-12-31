import * as React from 'react';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import {
  IConfig,
  IFlowChartCallbacks,
  ILink
} from '@mrblenny/react-flow-chart';

import { CellInfo } from '../common/CellInfo';
import { CellInfoHeader } from '../common/CellInfoHeader';
import {
  IChart,
  INode,
  replaceDraftComponentOccurrences,
  SetChart
} from '../../utils/chart';
import { ReplaceDraftComponentDialog } from './ReplaceDraftComponentDialog';

function LinkEditor({ link, onClose }: { link: ILink; onClose: () => void }) {
  return <CellInfoHeader onClose={onClose}>Link</CellInfoHeader>;
}

function NodeEditor({
  node,
  setChart,
  onClose
}: {
  node: INode;
  setChart: SetChart;
  onClose: () => void;
}) {
  const [replaceDialogOpen, setReplaceDialogOpen] = React.useState(false);
  const cell = node.properties.cell;

  return (
    <>
      <CellInfoHeader onClose={onClose}>{cell.title}</CellInfoHeader>
      <CellInfo cell={cell} />
      {cell.is_draft === true && (
        <div style={{ margin: '15px' }}>
          <Button variant="outlined" onClick={() => setReplaceDialogOpen(true)}>
            Replace with containerized component
          </Button>
          <ReplaceDraftComponentDialog
            open={replaceDialogOpen}
            draftCell={cell}
            onClose={() => setReplaceDialogOpen(false)}
            onReplace={implementedCell =>
              setChart(currentChart =>
                currentChart
                  ? replaceDraftComponentOccurrences(
                      currentChart,
                      node.id,
                      implementedCell
                    )
                  : currentChart
              )
            }
          />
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
  setChart: SetChart;
  callbacks: IFlowChartCallbacks;
  config: IConfig;
}) {
  // when no chart element is selected, chart.selected === {}
  if (!chart.selected.id) {
    return <></>;
  }

  function onClose() {
    setChart(currentChart =>
      currentChart ? { ...currentChart, selected: {} } : currentChart
    );
  }

  return (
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
          setChart={setChart}
          onClose={onClose}
        />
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
  );
}
