import { generateDraftCellSource, notebookKernelLanguage } from './notebook';

const draftCell = {
  title: 'example-cell',
  description: 'First line\nSecond line',
  inputs: [{ name: 'value', type: 'int' }],
  outputs: [
    { name: 'result', type: 'str' },
    { name: 'untyped_result', type: null }
  ]
};

describe('generateDraftCellSource', () => {
  test('includes a NaaVRE interface and Python output assertions', () => {
    const source = generateDraftCellSource(draftCell, 'python');

    expect(source).toContain('# NaaVRE:\n#   cell:');
    expect(source).toContain('#       - value: Integer');
    expect(source).toContain('#       - result: String');
    expect(source).toContain('# Second line');
    expect(source).toContain(
      'assert isinstance(result, str), "Output \'result\' must be of type str"'
    );
    expect(source).toContain(
      'assert isinstance(untyped_result, object), "Output \'untyped_result\' must be of type object"'
    );
  });

  test('generates R stopifnot checks for typed outputs', () => {
    const source = generateDraftCellSource(draftCell, 'r');

    expect(source).toContain(
      'stopifnot("Output \'result\' must be character" = is.character(result))'
    );
    expect(source).toContain('# untyped_result: type unspecified');
  });
});

describe('notebookKernelLanguage', () => {
  test.each([
    [{ kernelspec: { language: 'R', name: 'ir' } }, 'r'],
    [{ kernelspec: { language: 'python', name: 'python3' } }, 'python'],
    [{ language_info: { name: 'R' } }, 'r'],
    [{ kernelspec: { language: 'Julia', name: 'julia-1.10' } }, null],
    [{}, null]
  ])('detects supported notebook kernels from metadata', (metadata, result) => {
    expect(notebookKernelLanguage(metadata)).toBe(result);
  });
});
