import { ICell } from '../naavre-common/types/NaaVRECatalogue/WorkflowCells';
import {
  cellToChartNode,
  defaultChart,
  replaceDraftComponentOccurrences
} from './chart';

function draftCell(url: string): ICell {
  return {
    url,
    title: 'Example',
    description: '',
    owner: 'owner',
    is_draft: true,
    container_image: null,
    dependencies: [],
    inputs: [{ name: 'input', type: 'str' }],
    outputs: [{ name: 'output', type: 'str' }],
    confs: [],
    params: [],
    secrets: []
  };
}

describe('replaceDraftComponentOccurrences', () => {
  it('replaces every occurrence and preserves matching links and node layout', () => {
    const draft = draftCell('draft-url');
    const firstId = 'draft-1';
    const secondId = 'draft-2';
    const otherId = 'other';
    const otherCell: ICell = {
      ...draftCell('other-url'),
      title: 'Other',
      is_draft: false,
      container_image: 'example/other:1'
    };
    const firstNode = cellToChartNode(draft);
    const secondNode = cellToChartNode(draft);
    const otherNode = cellToChartNode(otherCell);
    firstNode.id = firstId;
    secondNode.id = secondId;
    otherNode.id = otherId;
    firstNode.position = { x: 10, y: 20 };
    secondNode.position = { x: 30, y: 40 };
    const chart = {
      ...defaultChart,
      nodes: {
        [firstId]: firstNode,
        [secondId]: secondNode,
        [otherId]: otherNode
      },
      links: {
        kept: {
          id: 'kept',
          from: { nodeId: firstId, portId: 'input' },
          to: { nodeId: otherId, portId: 'input' }
        },
        removed: {
          id: 'removed',
          from: { nodeId: secondId, portId: 'output' },
          to: { nodeId: otherId, portId: 'input' }
        }
      }
    };
    const firstPosition = firstNode.position;
    const secondPosition = secondNode.position;
    const implemented: ICell = {
      ...draft,
      url: 'implemented-url',
      is_draft: false,
      title: 'Example',
      version: 2,
      container_image: 'example/implemented:2',
      inputs: [{ name: 'input', type: null }],
      outputs: []
    };

    const replaced = replaceDraftComponentOccurrences(
      chart,
      firstId,
      implemented
    );

    expect(replaced.nodes[firstId]).toMatchObject({
      id: firstId,
      position: firstPosition,
      properties: { cell: implemented }
    });
    expect(replaced.nodes[secondId]).toMatchObject({
      id: secondId,
      position: secondPosition,
      properties: { cell: implemented }
    });
    expect(replaced.nodes[otherId].properties.cell).toEqual(otherCell);
    expect(replaced.links.kept).toBeDefined();
    expect(replaced.links.removed).toBeUndefined();
  });

  it('does not replace a node with an unrelated port link', () => {
    const draft = draftCell('draft-url');
    const draftId = 'draft';
    const otherId = 'other';
    const otherCell: ICell = {
      ...draftCell('other-url'),
      title: 'Other',
      is_draft: false,
      container_image: 'example/other:1'
    };
    const draftNode = cellToChartNode(draft);
    const otherNode = cellToChartNode(otherCell);
    draftNode.id = draftId;
    otherNode.id = otherId;
    const chart = {
      ...defaultChart,
      nodes: { [draftId]: draftNode, [otherId]: otherNode },
      links: {
        unrelated: {
          id: 'unrelated',
          from: { nodeId: otherId, portId: 'missing-port' },
          to: { nodeId: draftId, portId: 'input' }
        }
      }
    };

    const replaced = replaceDraftComponentOccurrences(chart, draftId, {
      ...draft,
      is_draft: false,
      container_image: 'example/implemented:1',
      inputs: [{ name: 'input', type: null }],
      outputs: [{ name: 'output', type: null }]
    });

    expect(replaced.links.unrelated).toBeDefined();
    expect(replaced.links.unrelated.to).toEqual({
      nodeId: draftId,
      portId: 'input'
    });
  });
});
