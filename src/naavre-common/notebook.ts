import type { IDocumentManager } from '@jupyterlab/docmanager';
import type { INotebookModel } from '@jupyterlab/notebook';
import type { Contents } from '@jupyterlab/services';

const DRAFT_CELL_METADATA = { draft_node: true };

export type CellLanguage = 'python' | 'r';

interface INotebookCodeCell {
  cell_type: 'code';
  id: string;
  metadata: Record<string, unknown>;
  source: string[];
  outputs: unknown[];
  execution_count: null;
}

interface INotebookDocument {
  nbformat: 4;
  nbformat_minor: 5;
  metadata: Record<string, unknown>;
  cells: INotebookCodeCell[];
}

const HEADER_TYPES: Record<string, string> = {
  int: 'Integer',
  float: 'Float',
  str: 'String',
  list: 'List'
};

const R_TYPES: Record<string, { predicate: string; label: string }> = {
  int: { predicate: 'is.numeric', label: 'numeric' },
  float: { predicate: 'is.numeric', label: 'numeric' },
  str: { predicate: 'is.character', label: 'character' },
  list: { predicate: 'is.list', label: 'list' }
};

function headerVariables(
  variables: Array<{ name: string; type: string | null }>
): string[] {
  return variables.map(variable => {
    const type = variable.type ? HEADER_TYPES[variable.type] : undefined;
    return type ? `- ${variable.name}: ${type}` : `- ${variable.name}`;
  });
}

function outputCheck(
  variable: { name: string; type: string | null },
  language: CellLanguage
): string {
  if (language === 'r') {
    const type = variable.type ? R_TYPES[variable.type] : undefined;
    return type
      ? `stopifnot("Output '${variable.name}' must be ${type.label}" = ${type.predicate}(${variable.name}))`
      : `# ${variable.name}: type unspecified`;
  }

  const type = variable.type || 'object';
  return `assert isinstance(${variable.name}, ${type}), "Output '${variable.name}' must be of type ${type}"`;
}

export function generateDraftCellSource(
  cell: {
    title: string;
    description?: string | null;
    inputs: Array<{ name: string; type: string | null }>;
    outputs: Array<{ name: string; type: string | null }>;
  },
  language: CellLanguage
): string {
  const lines = [`# ${cell.title}`, '# Description:'];
  if (cell.description) {
    lines.push(...cell.description.split('\n').map(line => `# ${line}`));
  }

  const header = ['NaaVRE:', '  cell:'];
  for (const [key, variables] of [
    ['inputs', cell.inputs],
    ['outputs', cell.outputs]
  ] as const) {
    if (variables.length === 0) {
      header.push(`    ${key}: []`);
    } else {
      header.push(`    ${key}:`);
      header.push(...headerVariables(variables).map(line => `      ${line}`));
    }
  }
  lines.push('# ---', ...header.map(line => `# ${line}`), '# ...');
  lines.push('', '# Cell implementation:', '# TODO');

  if (cell.outputs.length > 0) {
    lines.push('', '# Output:');
    lines.push(...cell.outputs.map(output => outputCheck(output, language)));
  }

  return lines.join('\n');
}

function createCellId(): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `draft-${Date.now().toString(36)}-${randomPart}`;
}

function toNotebookCell(source: string): INotebookCodeCell {
  const lines = source.split('\n');
  return {
    cell_type: 'code',
    id: createCellId(),
    metadata: { ...DRAFT_CELL_METADATA },
    source: lines.map((line, index) =>
      index < lines.length - 1 ? `${line}\n` : line
    ),
    outputs: [],
    execution_count: null
  };
}

function notebookMetadata(language: CellLanguage): Record<string, unknown> {
  return language === 'r'
    ? {
        kernelspec: { display_name: 'R', language: 'R', name: 'ir' },
        language_info: { name: 'R' }
      }
    : {
        kernelspec: {
          display_name: 'Python 3',
          language: 'python',
          name: 'python3'
        },
        language_info: { name: 'python', version: '3.9.0' }
      };
}

export async function listNotebookPaths(
  contents: Contents.IManager,
  directoryPath = '/'
): Promise<string[]> {
  const directory = await contents.get(directoryPath);
  if (!Array.isArray(directory.content)) {
    return [];
  }

  const nestedPaths = await Promise.all(
    directory.content.map(async (entry: Contents.IModel) => {
      if (entry.type === 'directory') {
        return listNotebookPaths(contents, entry.path);
      }
      return entry.type === 'notebook' ? [entry.path] : [];
    })
  );

  return nestedPaths.flat().sort((a, b) => a.localeCompare(b));
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function notebookKernelLanguage(metadata: unknown): CellLanguage | null {
  const notebookMetadata = record(metadata);
  const kernelspec = record(notebookMetadata?.kernelspec);
  const languageInfo = record(notebookMetadata?.language_info);
  const language =
    typeof kernelspec?.language === 'string'
      ? kernelspec.language.toLowerCase()
      : typeof languageInfo?.name === 'string'
        ? languageInfo.name.toLowerCase()
        : '';
  const name =
    typeof kernelspec?.name === 'string' ? kernelspec.name.toLowerCase() : '';

  if (language === 'r' || name === 'ir' || name.startsWith('ir-')) {
    return 'r';
  }
  if (language === 'python' || name.startsWith('python')) {
    return 'python';
  }
  return null;
}

export async function getNotebookKernelLanguage(
  contents: Contents.IManager,
  path: string
): Promise<CellLanguage | null> {
  const notebook = await contents.get(path, { content: true });
  if (notebook.type !== 'notebook') {
    throw new Error(`"${path}" is not a notebook.`);
  }
  const content = record(notebook.content);
  return notebookKernelLanguage(content?.metadata);
}

function isNotFound(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('response' in error)) {
    return false;
  }
  const response = error.response;
  return (
    typeof response === 'object' &&
    response !== null &&
    'status' in response &&
    response.status === 404
  );
}

export async function createNotebookWithDraftCell(
  contents: Contents.IManager,
  docManager: IDocumentManager,
  path: string,
  source: string,
  language: CellLanguage
): Promise<void> {
  try {
    await contents.get(path);
    throw new Error(`"${path}" already exists. Choose a different name.`);
  } catch (error) {
    if (!isNotFound(error)) {
      throw error;
    }
  }

  const notebook: INotebookDocument = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: notebookMetadata(language),
    cells: [toNotebookCell(source)]
  };
  await contents.save(path, {
    type: 'notebook',
    format: 'json',
    content: notebook
  });

  const widget = docManager.open(path, undefined, undefined, {
    activate: false
  });
  if (!widget) {
    throw new Error(`Could not open "${path}".`);
  }
}

export async function appendDraftCellToNotebook(
  docManager: IDocumentManager,
  path: string,
  source: string
): Promise<void> {
  const widget =
    docManager.findWidget(path) ??
    docManager.open(path, undefined, undefined, { activate: false });
  if (!widget) {
    throw new Error(`Could not open "${path}" as a notebook.`);
  }

  await widget.context.ready;
  const contextModel = widget.context.model;
  if (
    !contextModel ||
    typeof contextModel !== 'object' ||
    !('sharedModel' in contextModel)
  ) {
    throw new Error(`"${path}" is not a notebook.`);
  }
  const model = contextModel as INotebookModel;
  if (typeof model.sharedModel?.addCell !== 'function') {
    throw new Error(`"${path}" is not a notebook.`);
  }

  model.sharedModel.addCell({
    cell_type: 'code',
    source,
    metadata: DRAFT_CELL_METADATA
  });
  await widget.context.save();
}
