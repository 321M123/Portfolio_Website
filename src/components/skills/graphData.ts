import type { SkillGroup } from '@/data/skills';

export type GraphNode = {
  id: string;
  kind: 'skill' | 'project' | 'hub';
  name: string;
  description: string;
  /** Index of the skill group (skills and hubs only). */
  group: number;
  /** Ids of directly linked skill/project nodes (hub links excluded). */
  neighbours: string[];
  /** Anchor to scroll to when a project node is clicked. */
  anchor?: string;
  x?: number;
  y?: number;
  z?: number;
  vx?: number;
  vy?: number;
  vz?: number;
};

export type GraphLink = {
  source: string | GraphNode;
  target: string | GraphNode;
  /** Hub links only hold a skill near its group; they are never drawn. */
  hub: boolean;
};

export const skillNodeId = (id: string) => `skill:${id}`;
const projectNodeId = (title: string) => `project:${title}`;
const hubNodeId = (id: string) => `hub:${id}`;

/** Projects living in the featured section rather than the #projects grid. */
const FEATURED_ANCHORS: Record<string, string> = { Onesheet: 'onesheet' };

/**
 * Builds the graph purely from `skillGroups`, so adding skills or projects
 * to src/data/skills.tsx is a data-only change.
 */
export function buildGraph(groups: SkillGroup[]) {
  const nodes = new Map<string, GraphNode>();
  const links: GraphLink[] = [];

  groups.forEach((group, gi) => {
    const hubId = hubNodeId(group.id);
    nodes.set(hubId, {
      id: hubId,
      kind: 'hub',
      name: group.title,
      description: '',
      group: gi,
      neighbours: [],
    });

    group.skills.forEach((skill) => {
      const sid = skillNodeId(skill.id);
      const skillNode: GraphNode = {
        id: sid,
        kind: 'skill',
        name: skill.name,
        description: skill.description,
        group: gi,
        neighbours: [],
      };
      nodes.set(sid, skillNode);
      links.push({ source: sid, target: hubId, hub: true });

      skill.projects.forEach((title) => {
        const pid = projectNodeId(title);
        let project = nodes.get(pid);
        if (!project) {
          project = {
            id: pid,
            kind: 'project',
            name: title,
            description: '',
            group: -1,
            neighbours: [],
            anchor: FEATURED_ANCHORS[title] ?? 'projects',
          };
          nodes.set(pid, project);
        }
        project.neighbours.push(sid);
        skillNode.neighbours.push(pid);
        links.push({ source: sid, target: pid, hub: false });
      });
    });
  });

  // Project descriptions list the skills used on them.
  nodes.forEach((n) => {
    if (n.kind !== 'project') return;
    const names = n.neighbours.map((id) => nodes.get(id)?.name).filter(Boolean);
    n.description = `Built with ${names.join(', ')}`;
  });

  const list = [...nodes.values()];
  return {
    nodes: list,
    links,
    skillCount: list.filter((n) => n.kind === 'skill').length,
    projectCount: list.filter((n) => n.kind === 'project').length,
  };
}
