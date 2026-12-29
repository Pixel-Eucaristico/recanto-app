'use client';

import { useParams } from 'next/navigation';
import { FormatorStudentDetailView } from './_FormatorStudentDetailView';

export default function FormatorStudentDetailPage() {
  const params = useParams();
  const studentId = String(params?.uid ?? '');
  return <FormatorStudentDetailView studentId={studentId} />;
}
