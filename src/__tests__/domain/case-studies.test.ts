import { CaseRunEntity } from '@/domain/case-studies/entities/CaseRun';
import { CaseStudyEntity } from '@/domain/case-studies/entities/CaseStudy';

describe('domain/case-studies', () => {
  describe('CaseRunEntity', () => {
    it('builds initial run state and appends choices cleanly', () => {
      const initial = CaseRunEntity.initial('cs1', 'u1', 'l1', 'n1');
      expect(initial.case_id).toBe('cs1');
      expect(initial.user_id).toBe('u1');
      expect(initial.lesson_id).toBe('l1');
      expect(initial.ended_at_node_id).toBe('n1');
      expect(initial.path).toEqual([{ node_id: 'n1' }]);

      const nextPath = CaseRunEntity.withChoice(initial.path, 'n1', 'c1', 'n2');
      expect(nextPath).toEqual([{ node_id: 'n1', choice_id: 'c1' }, { node_id: 'n2' }]);

      // If last step does not match nodeId, appends nextNodeId without mutating original
      const mismatched = CaseRunEntity.withChoice(initial.path, 'other', 'c2', 'n3');
      expect(mismatched).toEqual([{ node_id: 'n1' }, { node_id: 'n3' }]);
      expect(initial.path).toEqual([{ node_id: 'n1' }]);
    });
  });

  describe('CaseStudyEntity', () => {
    it('validates a connected case study with no errors', () => {
      const errors = CaseStudyEntity.validate({
        title: 'Caso Vocacional',
        start_node_id: 'n1',
        nodes: {
          n1: {
            id: 'n1',
            text: 'Situação inicial',
            choices: [{ id: 'c1', label: 'Prosseguir', next_node_id: 'n2' }],
          },
          n2: { id: 'n2', text: 'Desfecho final', is_end: true },
        },
      });
      expect(errors).toEqual([]);
    });

    it('reports title, start node, node count, choice, self-loop, and unreachable errors', () => {
      const errors = CaseStudyEntity.validate({
        title: 'Oi',
        start_node_id: 'missing',
        nodes: {
          n1: {
            id: 'n1',
            text: '',
            choices: [
              { id: 'c1', label: '', next_node_id: '' },
              { id: 'c2', label: 'Loop', next_node_id: 'n1' },
              { id: 'c3', label: 'Ghost', next_node_id: 'n99' },
            ],
          },
        },
      });
      expect(errors.some((e) => e.includes('Título'))).toBe(true);
      expect(errors.some((e) => e.includes('Nó de início'))).toBe(true);
      expect(errors.some((e) => e.includes('ao menos 2 nós'))).toBe(true);
      expect(errors.some((e) => e.includes('texto vazio'))).toBe(true);
      expect(errors.some((e) => e.includes('label vazio'))).toBe(true);
      expect(errors.some((e) => e.includes('sem destino'))).toBe(true);
      expect(errors.some((e) => e.includes('auto-loop'))).toBe(true);
      expect(errors.some((e) => e.includes('não existe'))).toBe(true);

      const unreachable = CaseStudyEntity.validate({
        title: 'Caso Desconectado',
        start_node_id: 'n1',
        nodes: {
          n1: { id: 'n1', text: 'Início', is_end: true },
          n2: { id: 'n2', text: 'Ilha isolada', is_end: true },
        },
      });
      expect(unreachable).toEqual(['Nós inalcançáveis: n2.']);
    });

    it('identifies terminal nodes and finds choices by id', () => {
      expect(CaseStudyEntity.isEnd(undefined)).toBe(true);
      expect(CaseStudyEntity.isEnd({ id: 'n1', text: 'a', is_end: true })).toBe(true);
      expect(CaseStudyEntity.isEnd({ id: 'n1', text: 'a', choices: [] })).toBe(true);
      const activeNode = {
        id: 'n1',
        text: 'a',
        choices: [{ id: 'c1', label: 'Ir', next_node_id: 'n2' }],
      };
      expect(CaseStudyEntity.isEnd(activeNode)).toBe(false);
      expect(CaseStudyEntity.getChoice(activeNode, 'c1')?.next_node_id).toBe('n2');
      expect(CaseStudyEntity.getChoice(activeNode, 'missing')).toBeUndefined();
    });
  });
});
