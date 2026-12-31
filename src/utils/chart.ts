import ColorHash from 'color-hash';
import {
  IChart as IChartRFC,
  INode as INodeRFC,
  IOnLinkCompleteInput
} from '@mrblenny/react-flow-chart';

import {
  ICell,
  VariableType
} from '../naavre-common/types/NaaVRECatalogue/WorkflowCells';
import { ISpecialCell } from './specialCells';

export interface IChartParam {
  node_id: string;
  name: string;
  value?: string;
  type?: VariableType;
  helpText?: string;
  noValueText?: string;
}

export interface INodeProps {
  cell: ICell;
}

export interface IChartProps {
  params: Array<IChartParam>;
}

export interface INode extends INodeRFC<INodeProps> {}
export interface IChart extends IChartRFC<IChartProps, INodeProps> {}
export type SetChart = (
  chart: IChart | ((previousChart: IChart | null) => IChart | null)
) => void;

export const defaultChart: IChart = {
  offset: {
    x: 0,
    y: 0
  },
  scale: 1,
  nodes: {},
  links: {},
  properties: {
    params: []
  },
  selected: {},
  hovered: {}
};

export function getVariableColor(name: string) {
  const colorHash = new ColorHash();
  return colorHash.hex(name);
}

export function cellToChartNode(cell: ICell | ISpecialCell): INode {
  const type = 'type' in cell ? cell.type : 'workflow-cell';

  return {
    id: cell.url,
    type: type,
    position: { x: 35, y: 15 },
    properties: {
      cell: cell
    },
    ports: Object.fromEntries([
      ...cell.inputs.map(v => {
        return [
          v.name,
          {
            id: v.name,
            type: 'left',
            properties: {
              color: getVariableColor(v.name),
              parentNodeType: type,
              parentNodeIsDraft: 'is_draft' in cell && cell.is_draft === true,
              parentNodeOwner: 'owner' in cell ? cell.owner : undefined
            }
          }
        ];
      }),
      ...cell.outputs.map(v => {
        return [
          v.name,
          {
            id: v.name,
            type: 'right',
            properties: {
              color: getVariableColor(v.name),
              parentNodeType: type,
              parentNodeIsDraft: 'is_draft' in cell && cell.is_draft === true,
              parentNodeOwner: 'owner' in cell ? cell.owner : undefined
            }
          }
        ];
      })
    ])
  };
}

export function replaceDraftComponentOccurrences(
  chart: IChart,
  draftNodeId: string,
  implementedCell: ICell
): IChart {
  const draftNode = chart.nodes[draftNodeId];
  if (draftNode?.properties.cell.is_draft !== true) {
    return chart;
  }

  const draftUrl = draftNode.properties.cell.url;
  const replacedNodeIds = new Set(
    Object.values(chart.nodes)
      .filter(
        node =>
          node.properties.cell.is_draft === true &&
          node.properties.cell.url === draftUrl
      )
      .map(node => node.id)
  );
  const nodes = { ...chart.nodes };
  for (const nodeId of replacedNodeIds) {
    const oldNode = chart.nodes[nodeId];
    const replacement = cellToChartNode(implementedCell);
    nodes[nodeId] = {
      ...replacement,
      id: nodeId,
      position: oldNode.position
    };
  }

  const links = Object.fromEntries(
    Object.entries(chart.links).filter(([, link]) => {
      const fromNodeId = link.from.nodeId;
      const toNodeId = link.to.nodeId;
      const fromNode = fromNodeId === undefined ? undefined : nodes[fromNodeId];
      const toNode = toNodeId === undefined ? undefined : nodes[toNodeId];
      return (
        (fromNodeId === undefined ||
          !replacedNodeIds.has(fromNodeId) ||
          link.from.portId === undefined ||
          fromNode?.ports[link.from.portId] !== undefined) &&
        (toNodeId === undefined ||
          !replacedNodeIds.has(toNodeId) ||
          link.to.portId === undefined ||
          toNode?.ports[link.to.portId] !== undefined)
      );
    })
  );

  return { ...chart, nodes, links };
}

export function validateLink(props: IOnLinkCompleteInput): boolean {
  const { fromNodeId, toNodeId } = props;
  // no links between same node
  if (fromNodeId === toNodeId) {
    return false;
  }
  return true;
}

export function getChartParam(
  chart: IChart | null,
  ChartParam: IChartParam
): string | undefined {
  if (chart === null) {
    return undefined;
  }
  const param = chart.properties.params.find(p => {
    return p.node_id === ChartParam.node_id && p.name === ChartParam.name;
  });
  return param?.value;
}

export function setChartParam(chart: IChart, chartParam: IChartParam): IChart {
  const { node_id, name, value } = chartParam;
  if (value === undefined) {
    console.warn(
      `Cannot set NodeParam with undefined value: ${JSON.stringify(chartParam)}`
    );
    return chart;
  }

  const isParamInChartProperties =
    getChartParam(chart, chartParam) !== undefined;
  let updatedParams: Array<IChartParam>;
  if (isParamInChartProperties) {
    if (value === '') {
      // remove from the params list
      updatedParams = chart.properties.params.filter(
        p => !(p.node_id === chartParam.node_id && p.name === chartParam.name)
      );
    } else {
      // update the value in the params list
      updatedParams = chart.properties.params.map(p =>
        p.node_id === chartParam.node_id && p.name === chartParam.name
          ? { ...p, value }
          : p
      );
    }
  } else {
    updatedParams = [...chart.properties.params, { node_id, name, value }];
  }

  return {
    ...chart,
    properties: {
      params: updatedParams
    }
  };
}

/** Chart without view-only state (pan, zoom, selection, hover)
 *
 * Ensures that the workflow always has the same contents and checksum, regardless of how it was displayed when it was submitted.
 */
export type INormalizedChart = Omit<
  IChart,
  'offset' | 'scale' | 'selected' | 'hovered'
>;

export function normalizeChart(chart: IChart): INormalizedChart {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { offset, scale, selected, hovered, ...normalized } = chart;
  return normalized;
}
