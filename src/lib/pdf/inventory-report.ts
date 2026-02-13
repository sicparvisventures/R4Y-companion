import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { Product } from '@/lib/supabase/types'

interface ReportOptions {
  organizationName: string
  category?: string
  includeImages?: boolean
  generatedAt?: Date
}

export async function generateInventoryPDF(
  products: Product[],
  options: ReportOptions
): Promise<Blob> {
  const { organizationName, category, generatedAt = new Date() } = options

  // Create PDF document (A4)
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 15

  // Header
  doc.setFillColor(255, 90, 95) // Coral accent
  doc.rect(0, 0, pageWidth, 35, 'F')

  // Logo/Title
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(24)
  doc.setFont('helvetica', 'bold')
  doc.text('LPQ Inventory', margin, 18)

  doc.setFontSize(12)
  doc.setFont('helvetica', 'normal')
  doc.text(organizationName, margin, 28)

  // Report info
  doc.setTextColor(17, 17, 17)
  doc.setFontSize(16)
  doc.setFont('helvetica', 'bold')
  doc.text(
    category ? `Inventory Report: ${category}` : 'Complete Inventory Report',
    margin,
    50
  )

  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(85, 85, 85)
  doc.text(
    `Generated: ${generatedAt.toLocaleDateString('nl-BE', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })}`,
    margin,
    58
  )

  // Summary stats
  const totalProducts = products.length
  const lowStockCount = products.filter(p => p.stock_actual < p.stock_par_min).length
  const totalStock = products.reduce((sum, p) => sum + p.stock_actual, 0)

  doc.setFontSize(11)
  doc.setTextColor(17, 17, 17)
  doc.text(`Total Products: ${totalProducts}`, margin, 70)
  doc.text(`Low Stock Items: ${lowStockCount}`, margin + 50, 70)
  doc.text(`Total Stock: ${totalStock} units`, margin + 100, 70)

  // Divider line
  doc.setDrawColor(229, 229, 229)
  doc.setLineWidth(0.5)
  doc.line(margin, 75, pageWidth - margin, 75)

  // Group products by category
  const productsByCategory = products.reduce((acc, product) => {
    const cat = product.category || 'Uncategorized'
    if (!acc[cat]) {
      acc[cat] = []
    }
    acc[cat].push(product)
    return acc
  }, {} as Record<string, Product[]>)

  let yPosition = 85

  // Generate table for each category
  const categories = Object.keys(productsByCategory).sort()

  for (const cat of categories) {
    const categoryProducts = productsByCategory[cat]

    // Check if we need a new page
    if (yPosition > pageHeight - 60) {
      doc.addPage()
      yPosition = 20
    }

    // Category header
    doc.setFillColor(247, 247, 249)
    doc.rect(margin, yPosition - 5, pageWidth - margin * 2, 10, 'F')
    doc.setFontSize(12)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(17, 17, 17)
    doc.text(`${cat} (${categoryProducts.length} items)`, margin + 3, yPosition + 2)

    yPosition += 12

    // Table data
    const tableData = categoryProducts.map(product => {
      const stockStatus =
        product.stock_actual < product.stock_par_min
          ? 'LOW'
          : product.stock_actual > product.stock_par_min * 1.5
          ? 'HIGH'
          : 'OK'

      return [
        product.sku || '-',
        product.name,
        product.stock_actual.toString(),
        product.stock_par_min.toString(),
        stockStatus,
      ]
    })

    // Generate table
    autoTable(doc, {
      startY: yPosition,
      head: [['SKU', 'Product Name', 'Stock', 'Par Level', 'Status']],
      body: tableData,
      margin: { left: margin, right: margin },
      headStyles: {
        fillColor: [255, 90, 95],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9,
      },
      bodyStyles: {
        fontSize: 9,
        textColor: [17, 17, 17],
      },
      alternateRowStyles: {
        fillColor: [250, 250, 250],
      },
      columnStyles: {
        0: { cellWidth: 25 },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 20, halign: 'center' },
        3: { cellWidth: 20, halign: 'center' },
        4: { cellWidth: 20, halign: 'center' },
      },
      didParseCell: (data) => {
        // Color the status column
        if (data.column.index === 4 && data.section === 'body') {
          const status = data.cell.raw as string
          if (status === 'LOW') {
            data.cell.styles.textColor = [239, 68, 68] // Red
            data.cell.styles.fontStyle = 'bold'
          } else if (status === 'HIGH') {
            data.cell.styles.textColor = [34, 197, 94] // Green
          }
        }
      },
    })

    // Get the final Y position after the table
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    yPosition = (doc as any).lastAutoTable.finalY + 15
  }

  // Footer on each page
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setTextColor(153, 153, 153)
    doc.text(
      `Page ${i} of ${pageCount}`,
      pageWidth / 2,
      pageHeight - 10,
      { align: 'center' }
    )
    doc.text(
      'LPQ Inventory Management System',
      margin,
      pageHeight - 10
    )
  }

  // Return as Blob
  return doc.output('blob')
}

export function downloadPDF(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

