import React from 'react';
import PageLoader from '../components/PageLoader';

export default function Loading() {
  return (
    <PageLoader
      message="جاري تحميل الصفحة..."
      subMessage="نجهز البيانات الآن"
      fullScreen={true}
    />
  );
}
