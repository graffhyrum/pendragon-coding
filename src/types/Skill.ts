export type SkillCategory =
	| 'QA & Testing'
	| 'Leadership'
	| 'Engineering'
	| 'AI & Agents';

export interface SkillData {
	imagePath: string;
	img_alt: string;
	title: string;
	skill_doc_link: string;
	category: SkillCategory;
}
